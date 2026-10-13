import { baseName } from "./helpers";
import type { Output, ProgressFn } from "./run";

const MIME: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime" };
export function validateVideo(file: File) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!MIME[ext]) throw new Error("Choose MP4, M4V, WebM or MOV. MP4 works on the most phones.");
  if (!file.size) throw new Error("This video file is empty.");
  if (file.size > 200 * 1024 * 1024) throw new Error("Videos up to 200 MB are supported. Larger movies need a dedicated encrypted media player.");
  return MIME[ext];
}
function encode(bytes: Uint8Array) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}
export async function protectVideo(output: Output, password: string, progress: ProgressFn): Promise<Output> {
  const file = new File([output.blob], output.name);
  const mime = validateVideo(file);
  if (!globalThis.crypto?.subtle) throw new Error("Video encryption requires a secure browser. Open this site over HTTPS.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const chunks: { iv: string; data: string }[] = [];
  const size = 4 * 1024 * 1024;
  for (let offset = 0; offset < file.size; offset += size) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await file.slice(offset, offset + size).arrayBuffer());
    chunks.push({ iv: encode(iv), data: encode(new Uint8Array(encrypted)) });
    progress("Encrypting your video…", Math.round(Math.min(offset + size, file.size) / file.size * 95));
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const payload = JSON.stringify({ salt: encode(salt), mime, chunks });
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FileForge — Protected video</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<style>:root{--bg:#f7f8fa;--fg:#22232a;--muted:#606571;--card:#fff;--primary:#d92139;--on-primary:#fff;--border:#dfe2e8;--error:#b31930}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px system-ui,sans-serif}main{max-width:960px;margin:auto;padding:32px 16px}header{display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:1px solid var(--border);padding-bottom:20px}h1{font-size:24px;margin:0}h2{font-size:22px}#gate{max-width:440px;margin:56px auto}label{display:block;margin:24px 0 8px}input{width:100%;font:inherit;border:1px solid var(--border);border-radius:6px;padding:14px;background:var(--card);color:var(--fg)}button{font:inherit;border:0;border-radius:6px;padding:14px 20px;background:var(--primary);color:var(--on-primary);cursor:pointer}form button{width:100%;margin-top:16px}button:disabled{opacity:.6}p{color:var(--muted);line-height:1.6}#status{color:var(--error);min-height:24px}video{width:100%;max-height:75vh;margin-top:24px;background:var(--fg)}[hidden]{display:none!important}:focus-visible{outline:3px solid var(--primary);outline-offset:3px}</style></head><body><main><header><h1>FileForge</h1><button id="lock" hidden>Lock video</button></header><section id="gate"><h2>Password-protected video</h2><form id="form"><label for="password">Password</label><input id="password" type="password" autocomplete="off" required><button id="unlock" type="submit">Unlock video</button><p id="status" role="status" aria-live="polite"></p></form><p>Open this file in a browser. Playback depends on support for the original video format.</p></section><video id="video" controls playsinline preload="metadata" hidden></video><p id="playback-error" hidden>This browser cannot play the original video format. Try a browser that supports it.</p></main><script id="encrypted" type="application/json">${payload}</script><script>
const payload=JSON.parse(document.getElementById('encrypted').textContent),video=document.getElementById('video'),gate=document.getElementById('gate'),lockButton=document.getElementById('lock'),form=document.getElementById('form'),input=document.getElementById('password'),status=document.getElementById('status'),unlock=document.getElementById('unlock'),playbackError=document.getElementById('playback-error');let url=null;
function decode(text){return Uint8Array.from(atob(text),c=>c.charCodeAt(0))}
function lock(){video.pause();video.removeAttribute('src');video.load();if(url)URL.revokeObjectURL(url);url=null;video.hidden=true;lockButton.hidden=true;gate.hidden=false;playbackError.hidden=true;input.value='';status.textContent=''}
lockButton.addEventListener('click',lock);window.addEventListener('pagehide',lock);video.addEventListener('error',()=>{playbackError.hidden=false});
form.addEventListener('submit',async event=>{event.preventDefault();if(!crypto.subtle){status.textContent='This browser cannot unlock encrypted files. Open in a browser with Web Crypto support.';return}unlock.disabled=true;status.textContent='Unlocking…';let password=input.value;input.value='';try{const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);password='';const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:decode(payload.salt),iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);const parts=[];for(const chunk of payload.chunks)parts.push(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(chunk.iv)},key,decode(chunk.data)));url=URL.createObjectURL(new Blob(parts,{type:payload.mime}));video.src=url;video.hidden=false;lockButton.hidden=false;gate.hidden=true;status.textContent='';video.load()}catch(error){status.textContent='Incorrect password or damaged file. Please try again.'}finally{password='';unlock.disabled=false}});
</script></body></html>`;
  return { name: `${baseName(output.name)}-protected.html`, blob: new Blob([html], { type: "text/html;charset=utf-8" }) };
}