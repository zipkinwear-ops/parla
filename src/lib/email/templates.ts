import type { Locale } from "@/i18n/config";
import type { Email } from "./index";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, paragraphs: string[], cta: { label: string; url: string }, footer: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f6f4ef;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#13233b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px" cellpadding="0" cellspacing="0"><tr><td>
<p style="font-size:20px;font-weight:800;margin:0 0 16px">parla</p>
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>
${paragraphs.map((p) => `<p style="font-size:15px;line-height:1.5;margin:0 0 12px">${esc(p)}</p>`).join("")}
<p style="margin:20px 0"><a href="${esc(cta.url)}" style="display:inline-block;background:#0f9f96;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">${esc(cta.label)}</a></p>
<p style="font-size:13px;color:#5b6577;word-break:break-all;margin:0 0 12px">${esc(cta.url)}</p>
<p style="font-size:12px;color:#8a93a3;margin:16px 0 0">${esc(footer)}</p>
</td></tr></table></td></tr></table></body></html>`;
}

export function verifyEmailMessage(locale: Locale, to: string, url: string): Email {
  const tr = locale === "tr";
  const title = tr ? "E-posta adresini doğrula" : "Confirm your email address";
  const body = tr
    ? ["Parla hesabını oluşturduğun için teşekkürler.", "Bu adresin sana ait olduğunu doğrulamak için aşağıdaki bağlantıyı aç. Bağlantı 24 saat geçerlidir."]
    : ["Thanks for creating a Parla account.", "Open the link below to confirm this address belongs to you. The link is valid for 24 hours."];
  const footer = tr ? "Bu hesabı sen oluşturmadıysan bu e-postayı yok sayabilirsin." : "If you didn't create this account, you can ignore this email.";
  const cta = { label: tr ? "E-postamı doğrula" : "Confirm my email", url };
  return { to, subject: title, text: [...body, url, footer].join("\n\n"), html: layout(title, body, cta, footer) };
}

export function resetPasswordMessage(locale: Locale, to: string, url: string): Email {
  const tr = locale === "tr";
  const title = tr ? "Şifreni sıfırla" : "Reset your password";
  const body = tr
    ? ["Parla hesabın için şifre sıfırlama istendi.", "Yeni bir şifre belirlemek için aşağıdaki bağlantıyı aç. Bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir. Şifre değişince tüm cihazlardaki oturumların kapanır."]
    : ["A password reset was requested for your Parla account.", "Open the link below to choose a new password. The link is valid for 1 hour and can be used once. Changing your password signs you out on every device."];
  const footer = tr ? "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez." : "If you didn't ask for this, ignore this email; your password stays the same.";
  const cta = { label: tr ? "Yeni şifre belirle" : "Choose a new password", url };
  return { to, subject: title, text: [...body, url, footer].join("\n\n"), html: layout(title, body, cta, footer) };
}
