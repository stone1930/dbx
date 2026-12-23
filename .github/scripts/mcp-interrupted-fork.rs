#[test]
#[ignore]
fn fork_interrupted_update() {
    use super::super::{binary_version, install_or_update, resolve};
    let current = resolve().unwrap();
    let bin = current.binary.parent().unwrap();
    let action = std::env::var("MCP_ACTION").unwrap();
    if action == "interrupt" {
        let _lock = acquire(bin).unwrap();
        let stage = tempfile::tempdir_in(bin).unwrap();
        let path = stage.path().join(EXE);
        fs::copy(std::env::var_os("MCP_FIXTURE").unwrap(), &path).unwrap();
        let next = binary_version(&path).unwrap();
        fs::write(stage.path().join(MARKER), &next).unwrap();
        prepare(bin,stage.path()).unwrap();
        fs::rename(path,bin.join(EXE)).unwrap();
        println!("Interrupted between publication renames at {next}");
        return;
    }
    let manual = binary_version(&current.binary).unwrap();
    assert!(bin.join(PENDING).exists());
    assert_eq!(manual, fs::read_to_string(bin.join(MARKER)).unwrap().trim());
    if action == "install" {
        let result = install_or_update(Some(&current),false,Some(&manual)).unwrap();
        assert!(result.contains("already installed"));
        assert_eq!(binary_version(&current.binary).unwrap(), manual);
    } else {
        current.uninstall().unwrap();
        assert!(!current.binary.exists() && !bin.join(MARKER).exists());
    }
    assert!(!bin.join(PENDING).exists());
    assert!(fs::read_dir(bin).unwrap().flatten().any(|e|e.file_name().to_string_lossy().starts_with(".dbx-mcp-recovery.") && e.path().join("journal.json").is_file()));
    println!("Desktop {action} after CMD {manual} succeeded with recovery archive preserved");
}
