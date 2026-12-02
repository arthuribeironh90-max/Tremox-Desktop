//! Security module - Windows Credential Manager / DPAPI for API key storage

use anyhow::Result;
use std::sync::OnceLock;
use windows::Win32::Security::Credentials::*;
use windows::Win32::Foundation::*;
use windows::core::PCWSTR;
use std::ffi::OsStr;
use std::os::windows::ffi::OsStrExt;

const CRED_PREFIX: &str = "Tremox_Provider_";

/// Get or initialize the credential manager
fn get_credential_manager() -> Result<()> {
    // Windows Credential Manager is available by default
    Ok(())
}

/// Convert string to wide string (UTF-16)
fn to_wide(s: &str) -> Vec<u16> {
    OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
}

/// Store a credential in Windows Credential Manager
pub fn store_credential(name: &str, secret: &str) -> Result<()> {
    get_credential_manager()?;
    
    let target_name = format!("{}{}", CRED_PREFIX, name);
    let mut target_name_wide = to_wide(&target_name);
    let mut user_name_wide = to_wide("api_key");
    let mut secret_wide = to_wide(secret);
    
    let credential = CREDENTIALW {
        Type: CRED_TYPE_GENERIC,
        TargetName: windows::core::PWSTR::from_raw(target_name_wide.as_mut_ptr()),
        UserName: windows::core::PWSTR::from_raw(user_name_wide.as_mut_ptr()),
        CredentialBlob: secret_wide.as_mut_ptr() as *mut u8,
        CredentialBlobSize: (secret_wide.len() * 2) as u32,
        Persist: CRED_PERSIST_LOCAL_MACHINE,
        AttributeCount: 0,
        Attributes: std::ptr::null_mut(),
        TargetAlias: windows::core::PWSTR(std::ptr::null_mut()),
        Comment: windows::core::PWSTR(std::ptr::null_mut()),
        LastWritten: Default::default(),
        Flags: windows::Win32::Security::Credentials::CRED_FLAGS(0),
    };
    
    unsafe {
        CredWriteW(&credential, 0)?;
    }
    
    Ok(())
}

/// Retrieve a credential from Windows Credential Manager
pub fn get_credential(name: &str) -> Result<Option<String>> {
    get_credential_manager()?;
    
    let target_name = format!("{}{}", CRED_PREFIX, name);
    let target_name_wide = to_wide(&target_name);
    
    unsafe {
        let mut cred_ptr: *mut CREDENTIALW = std::ptr::null_mut();
        let result = CredReadW(
            windows::core::PCWSTR::from_raw(target_name_wide.as_ptr()),
            CRED_TYPE_GENERIC,
            0,
            &mut cred_ptr,
        );
        
        if result.is_err() {
            let err = result.unwrap_err();
            // Not found
            if err.code().0 == 0x8007044F { // ERROR_NOT_FOUND
                return Ok(None);
            }
            return Err(anyhow::anyhow!("Failed to read credential: {}", err));
        }
        
        if cred_ptr.is_null() {
            return Ok(None);
        }
        
        let cred = &*cred_ptr;
        let blob = std::slice::from_raw_parts(
            cred.CredentialBlob as *const u8,
            cred.CredentialBlobSize as usize,
        );
        
        // Convert from UTF-16
        let wide_chars: Vec<u16> = blob
            .chunks_exact(2)
            .map(|c| u16::from_le_bytes([c[0], c[1]]))
            .take_while(|&c| c != 0)
            .collect();
        
        let secret = String::from_utf16(&wide_chars)?;
        
        // Free the credential
        CredFree(cred_ptr as *mut _);
        
        Ok(Some(secret))
    }
}

/// Delete a credential from Windows Credential Manager
pub fn delete_credential(name: &str) -> Result<()> {
    get_credential_manager()?;
    
    let target_name = format!("{}{}", CRED_PREFIX, name);
    let target_name_wide = to_wide(&target_name);
    
    unsafe {
        CredDeleteW(
            windows::core::PCWSTR::from_raw(target_name_wide.as_ptr()),
            CRED_TYPE_GENERIC,
            0,
        )?;
    }
    
    Ok(())
}

/// List all credentials with the Tremox prefix
pub fn list_credentials(prefix: Option<&str>) -> Result<Vec<String>> {
    get_credential_manager()?;
    
    let filter = format!("{}*", prefix.unwrap_or(CRED_PREFIX));
    let filter_wide = to_wide(&filter);
    
    unsafe {
        let mut cred_ptr: *mut *mut CREDENTIALW = std::ptr::null_mut();
        let mut count: u32 = 0;
        
        CredEnumerateW(
            windows::core::PCWSTR::from_raw(filter_wide.as_ptr()),
            windows::Win32::Security::Credentials::CRED_ENUMERATE_FLAGS(0),
            &mut count,
            &mut cred_ptr,
        )?;
        
        let mut results = Vec::new();
        
        if count > 0 && !cred_ptr.is_null() {
            let creds = std::slice::from_raw_parts(cred_ptr, count as usize);
            
            for cred_ptr in creds {
                let cred = &**cred_ptr;
                let target_name = String::from_utf16_lossy(
                    std::slice::from_raw_parts(
                        cred.TargetName.0 as *const u16,
                        (0..).take_while(|&i| unsafe { *cred.TargetName.0.add(i) != 0 }).count(),
                    ),
                );
                
                // Extract the provider name from the target name
                if let Some(name) = target_name.strip_prefix(CRED_PREFIX) {
                    results.push(name.to_string());
                }
            }
        }
        
        if !cred_ptr.is_null() {
            CredFree(cred_ptr as *mut _);
        }
        
        Ok(results)
    }
}

/// Validate that we can access the credential manager
pub fn validate_access() -> Result<bool> {
    match list_credentials(None) {
        Ok(_) => Ok(true),
        Err(e) => {
            tracing::warn!("Credential manager access failed: {}", e);
            Ok(false)
        }
    }
}