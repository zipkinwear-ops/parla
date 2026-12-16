/**
 * Minimal SMTP test double, used ONLY by the E2E suite so the app's real SMTP
 * path (nodemailer → SMTP_URL) runs without a mail provider. It accepts every
 * message and keeps it in memory; never imported by the application.
 *
 * HTTP GET /__mails on the companion port returns [{ to, subject, text }].
 */
import net from "node:net";
import http from "node:http";

function decodeQuotedPrintable(s) {
  return s.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function decodeHeader(v) {
  // =?UTF-8?Q?...?= / =?UTF-8?B?...?= encoded words
  return v.replace(/=\?utf-8\?([qb])\?([^?]*)\?=/gi, (_, enc, data) =>
    enc.toLowerCase() === "b" ? Buffer.from(data, "base64").toString("utf8") : Buffer.from(decodeQuotedPrintable(data.replace(/_/g, " ")), "latin1").toString("utf8"),
  ).replace(/\?=\s+=\?/g, "");
}

function parse(raw) {
  const unfolded = raw.replace(/\r\n[ \t]+/g, " ");
  const subject = decodeHeader((unfolded.match(/^Subject: (.*)$/im) ?? [])[1] ?? "");
  // Plain-text part: everything after a text/plain header block until the next boundary.
  const m = raw.match(/Content-Type: text\/plain[\s\S]*?\r?\n\r?\n([\s\S]*?)(\r?\n--|$)/i);
  let text = m ? m[1] : raw;
  if (/Content-Transfer-Encoding: quoted-printable/i.test(raw)) text = Buffer.from(decodeQuotedPrintable(text), "latin1").toString("utf8");
  return { subject, text };
}

export async function startMockSmtp(smtpPort, httpPort) {
  const mails = [];
  const smtp = net.createServer((sock) => {
    let rcpt = [];
    let data = null;
    let buf = "";
    sock.write("220 mock-smtp ready\r\n");
    sock.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      for (;;) {
        if (data !== null) {
          const end = buf.indexOf("\r\n.\r\n");
          if (end === -1) return;
          data += buf.slice(0, end);
          buf = buf.slice(end + 5);
          mails.push({ to: rcpt.join(","), ...parse(data.replace(/^\.\./gm, ".")) });
          data = null;
          rcpt = [];
          sock.write("250 OK queued\r\n");
          continue;
        }
        const nl = buf.indexOf("\r\n");
        if (nl === -1) return;
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 2);
        const cmd = line.slice(0, 4).toUpperCase();
        if (cmd === "EHLO") sock.write("250-mock-smtp\r\n250-8BITMIME\r\n250 SMTPUTF8\r\n");
        else if (cmd === "HELO") sock.write("250 mock-smtp\r\n");
        else if (cmd === "MAIL") sock.write("250 OK\r\n");
        else if (cmd === "RCPT") {
          rcpt.push((line.match(/<([^>]+)>/) ?? [])[1] ?? "");
          sock.write("250 OK\r\n");
        } else if (cmd === "DATA") {
          data = "";
          sock.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (cmd === "QUIT") {
          sock.end("221 Bye\r\n");
        } else if (cmd === "RSET" || cmd === "NOOP") sock.write("250 OK\r\n");
        else sock.write("502 Not implemented\r\n");
      }
    });
    sock.on("error", () => {});
  });
  const api = http.createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(mails));
  });
  await Promise.all([new Promise((r) => smtp.listen(smtpPort, "127.0.0.1", r)), new Promise((r) => api.listen(httpPort, "127.0.0.1", r))]);
  return { close: () => (smtp.close(), api.close()) };
}
