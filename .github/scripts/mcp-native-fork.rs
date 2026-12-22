#[cfg(windows)]
#[test]
fn fork_real_windows_releases() {
    use super::super::{binary_version, install_or_update, resolve};
    use std::os::windows::fs::OpenOptionsExt;
    for cmd in ["powershell.exe", "pwsh.exe"] {
        assert_eq!(std::process::Command::new(cmd).arg("-NoProfile").arg("-NonInteractive").arg("-Command").arg("exit").status().unwrap_err().kind(), std::io::ErrorKind::NotFound);
    }
    assert_eq!(architecture().unwrap(), "win32-x64");
    assert!(resolve().is_none());
    let old = "0.4.154";
    let new = "0.4.155";
    println!("{}", install_or_update(None, false, Some(old)).unwrap());
    let previous = resolve().unwrap();
    let exe = &previous.binary;
    let marker = exe.with_file_name(MARKER);
    assert_eq!(binary_version(exe).as_deref(), Some(old));
    let original = Sha256::digest(fs::read(exe).unwrap());
    let lock = fs::OpenOptions::new().read(true).share_mode(1).open(&marker).unwrap();
    let err = install_or_update(Some(&previous), false, Some(new)).unwrap_err();
    println!("{err}");
    assert!(err.contains("Replace .dbx-mcp-version") && err.contains("Previous installation state restored"));
    drop(lock);
    assert_eq!(Sha256::digest(fs::read(exe).unwrap()), original);
    assert_eq!(binary_version(exe).as_deref(), Some(old));
    assert_eq!(fs::read_to_string(&marker).unwrap().trim(), old);
    println!("{}", install_or_update(Some(&previous), false, Some(new)).unwrap());
    assert_eq!(binary_version(exe).as_deref(), Some(new));
    assert_eq!(fs::read_to_string(&marker).unwrap().trim(), new);
    assert!(!exe.with_file_name(".dbx-mcp-pending").exists());
    let installed = resolve().unwrap();
    assert!(install_or_update(Some(&installed), false, Some(old)).unwrap().contains("Keeping newer"));
    assert_eq!(binary_version(exe).as_deref(), Some(new));
    installed.uninstall().unwrap();
    assert!(!exe.exists() && !marker.exists());
}
