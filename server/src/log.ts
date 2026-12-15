// Logging for the systemd journal (`journalctl -u ftcpanel-ingest-quick`).
// Under systemd (JOURNAL_STREAM is set), each line gets a syslog priority prefix such as "<3>", which
// journald turns into the entry's level (errors show red, `journalctl -p warning` filters them), and no
// timestamp since the journal adds its own. Run by hand, lines get an ISO timestamp instead.

const journal = !!process.env.JOURNAL_STREAM;

function write(priority: number, stream: NodeJS.WriteStream, message: string) {
	for (const line of message.split('\n')) {
		stream.write(journal ? `<${priority}>${line}\n` : `${new Date().toISOString()} ${line}\n`);
	}
}

export const log = {
	info: (message: string) => write(6, process.stdout, message),
	warn: (message: string) => write(4, process.stderr, message),
	error: (message: string) => write(3, process.stderr, message)
};
