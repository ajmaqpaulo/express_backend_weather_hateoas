const BANNER = `
     ____   _    _   _ ____  ____      _    ____  _____
    |  _ \\ / \\  | \\ | |  _ \\|  _ \\    / \\  |  _ \\| ____|
    | |_) / _ \\ |  \\| | | | | |_) |  / _ \\ | | | |  _|
    |  __/ ___ \\| |\\  | |_| |  _ <  / ___ \\| |_| | |___
    |_| /_/   \\_\\_| \\_|____/|_| \\_\\/_/   \\_\\____/|_____|
`;

/** Same PAANDRADE signature as the rest of the portfolio. */
export function printBanner(subtitle) {
  process.stdout.write(BANNER + '\n');
  process.stdout.write('    ' + subtitle + '\n\n');
}
