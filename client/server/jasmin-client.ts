import net from "net";

const JASMIN_HOST = "127.0.0.1";
const JASMIN_PORT = 8990;
const JASMIN_USER = "jcliadmin";
const JASMIN_PASS = "jclipwd";

/**
 * Executes a sequence of JCLI commands against Jasmin's telnet interface.
 * 
 * Flow:
 *  1. Connect → wait for "Username:"
 *  2. Send username → wait for "Password:"
 *  3. Send password → wait for "jcli :"
 *  4. For each command, send it and wait for next prompt ("jcli :" or ">")
 *  5. After last command, send "persist" then "quit"
 */
export async function executeJasminCommands(commands: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = new net.Socket();
    let output = "";
    let buffer = "";
    const queue = [...commands];
    let phase: "auth-user" | "auth-pass" | "ready" | "submode" | "done" = "auth-user";

    // Timeout safety: if nothing happens in 15s, bail out
    const timeout = setTimeout(() => {
      client.destroy();
      resolve(output); // resolve with whatever we got
    }, 15000);

    const sendNext = () => {
      if (queue.length === 0) {
        // No more commands - persist and quit
        client.write("persist\n");
        phase = "done";
      } else {
        const cmd = queue.shift()!;
        client.write(cmd + "\n");
        // If entering a sub-mode command, switch to submode phase
        if (cmd.startsWith("user -a") || cmd.startsWith("user -u") || cmd.startsWith("group -a") || cmd.startsWith("group -u")) {
          phase = "submode";
        } else if (cmd === "ok" || cmd === "ko") {
          phase = "ready"; // after ok/ko we return to main jcli prompt
        }
      }
    };

    client.connect(JASMIN_PORT, JASMIN_HOST, () => {
      // Connected - wait for "Username:" prompt
    });

    client.on("data", (data) => {
      const chunk = data.toString();
      output += chunk;
      buffer += chunk;

      // Check for prompts and react accordingly
      if (phase === "auth-user" && buffer.includes("Username:")) {
        buffer = "";
        client.write(JASMIN_USER + "\n");
        phase = "auth-pass";
      } else if (phase === "auth-pass" && buffer.includes("Password:")) {
        buffer = "";
        client.write(JASMIN_PASS + "\n");
        phase = "ready";
      } else if (phase === "ready" && (buffer.includes("jcli :") || buffer.includes("jcli:"))) {
        buffer = "";
        sendNext();
      } else if (phase === "submode" && buffer.includes(">")) {
        // We're in a sub-mode (user -a / group -a), wait for > prompt
        buffer = "";
        sendNext();
      } else if (phase === "done" && (buffer.includes("jcli :") || buffer.includes("jcli:"))) {
        buffer = "";
        client.write("quit\n");
      }
    });

    client.on("close", () => {
      clearTimeout(timeout);
      resolve(output);
    });

    client.on("error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}
