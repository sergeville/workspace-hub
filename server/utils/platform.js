/**
 * platform.js
 * Cross-platform utilities for opening folders, URLs, and editors.
 * Isolates OS-specific behavior in one place.
 */

import { exec } from 'child_process';

const platform = process.platform;

// Open a URL in the default browser
export function openUrl(url) {
  const cmd = platform === 'darwin' ? `open "${url}"`
    : platform === 'win32' ? `start "${url}"`
    : `xdg-open "${url}"`;
  return runCmd(cmd);
}

// Open a folder in Finder/Explorer/Files
export function openFolder(path) {
  const cmd = platform === 'darwin' ? `open "${path}"`
    : platform === 'win32' ? `explorer "${path}"`
    : `xdg-open "${path}"`;
  return runCmd(cmd);
}

// Open a path in VS Code (uses the `code` CLI — must be installed)
export function openInVSCode(path) {
  return runCmd(`code "${path}"`);
}

// Open a specific file (README etc)
export function openFile(path) {
  const cmd = platform === 'darwin' ? `open "${path}"`
    : platform === 'win32' ? `start "" "${path}"`
    : `xdg-open "${path}"`;
  return runCmd(cmd);
}

function runCmd(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}
