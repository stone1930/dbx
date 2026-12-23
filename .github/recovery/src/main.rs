mod transaction {
    include!("../../../src-tauri/src/commands/mcp_windows/transaction.rs");
    pub fn interrupt(bin:&Path, replacement:&Path) {
        let _lock=acquire(bin).unwrap();
        let stage=tempfile::tempdir_in(bin).unwrap();
        fs::copy(replacement,stage.path().join(EXE)).unwrap();
        fs::write(stage.path().join(MARKER),b"0.4.10\n").unwrap();
        prepare(bin,stage.path()).unwrap();
        fs::rename(stage.path().join(EXE),bin.join(EXE)).unwrap();
        // Stop between the two publication renames. OS closes the handle.
        std::process::exit(0);
    }
}
fn main(){
    let mut args=std::env::args_os().skip(1);
    let bin=std::path::PathBuf::from(args.next().unwrap());
    if let Some(replacement)=args.next(){transaction::interrupt(&bin,std::path::Path::new(&replacement));}
    for attempt in 1..=3 {
        match transaction::acquire(&bin) {
            Ok(_lock)=>println!("attempt {attempt}: lock and recovery succeeded"),
            Err(err)=>println!("attempt {attempt}: {err}"),
        }
    }
}
