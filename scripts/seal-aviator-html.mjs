import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function digest128(input) {
  const s = String(input || '');
  let h1 = 0x811c9dc5 | 0;
  let h2 = 0x9e3779b9 | 0;
  let h3 = 0x85ebca6b | 0;
  let h4 = 0xc2b2ae35 | 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ ((c + i * 31) & 0xffff), 0x85ebca6b);
    h3 = Math.imul(h3 ^ ((c * 131 + i) & 0xffff), 0xc2b2ae35);
    h4 = Math.imul(h4 ^ ((c ^ (i * 17)) & 0xffff), 0x27d4eb2f);
    h2 ^= h2 >>> 13;
    h4 ^= h4 >>> 15;
  }
  h1 ^= h3 >>> 11;
  h2 ^= h4 >>> 7;
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0') +
    (h3 >>> 0).toString(16).padStart(8, '0') +
    (h4 >>> 0).toString(16).padStart(8, '0')
  );
}

const ROOT = process.cwd();
const SRC_PATH = path.join(ROOT, 'src/standalone/aviator.source.html');
const OUT_PATH = path.join(ROOT, 'public/aviator.html');

const srcHtml = fs.readFileSync(SRC_PATH, 'utf8');
const openTag = '<script>';
const closeTag = '</script>';
const startIdx = srcHtml.lastIndexOf(openTag);
const endIdx = srcHtml.lastIndexOf(closeTag);

if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
  throw new Error('Could not locate <script>...</script> in source HTML.');
}

const jsPayload = srcHtml.slice(startIdx + openTag.length, endIdx).trim();

// Verify no sensitive passcode literal leaked into source JS
if (jsPayload.includes('vidusha5621')) {
  throw new Error('Security check failed: plaintext passcode literal detected in source JS.');
}

// Generate per-build Fisher-Yates S-box permutation [0..255]
const sbox = Array.from({ length: 256 }, (_, i) => i);
for (let i = 255; i > 0; i--) {
  const j = crypto.randomInt(0, i + 1);
  [sbox[i], sbox[j]] = [sbox[j], sbox[i]];
}
const invSbox = new Array(256);
for (let i = 0; i < 256; i++) {
  invSbox[sbox[i]] = i;
}

// Generate 32-byte encryption key split across 4 key fragments
const keyBytes = Array.from(crypto.randomBytes(32));
const k0 = keyBytes.slice(0, 8);
const k1 = keyBytes.slice(8, 16);
const k2 = keyBytes.slice(16, 24);
const k3 = keyBytes.slice(24, 32);

const plainBuf = Buffer.from(jsPayload, 'utf8');
const cipherBuf = Buffer.alloc(plainBuf.length);
for (let i = 0; i < plainBuf.length; i++) {
  const kb = keyBytes[i & 31] ^ ((i * 73 + keyBytes[(i + 7) & 31]) & 0xff);
  const sub = sbox[plainBuf[i]];
  cipherBuf[i] = (sub ^ kb ^ ((i >>> 8) & 0xff)) & 0xff;
}

const b64 = cipherBuf.toString('base64');
const chunkSize = 180;
const chunks = [];
for (let i = 0; i < b64.length; i += chunkSize) {
  chunks.push(b64.slice(i, i + chunkSize));
}

const postDigest = digest128(jsPayload);
const envMaterial = [
  invSbox.join(','),
  k0.join(','),
  k1.join(','),
  k2.join(','),
  k3.join(','),
  chunks.join(''),
  postDigest
].join('|');
const envDigest = digest128(envMaterial);

const wrappedScript = `(function(){
"use strict";
var _0xI=${JSON.stringify(invSbox)};
var _k0=${JSON.stringify(k0)};
var _k1=${JSON.stringify(k1)};
var _k2=${JSON.stringify(k2)};
var _k3=${JSON.stringify(k3)};
var _0xP=${JSON.stringify(chunks)};
try{
var _key=_k0.concat(_k1,_k2,_k3);
var _raw=atob(_0xP.join(""));
var _out=new Uint8Array(_raw.length);
for(var _i=0;_i<_raw.length;_i++){
var _kb=_key[_i&31]^((_i*73+_key[(_i+7)&31])&255);
var _sub=(_raw.charCodeAt(_i)^_kb^((_i>>>8)&255))&255;
_out[_i]=_0xI[_sub];
}
var _src;
if(typeof TextDecoder!=="undefined"){_src=new TextDecoder("utf-8",{fatal:true}).decode(_out);}
else{var _str="";for(var _j=0;_j<_out.length;_j++){_str+=String.fromCharCode(_out[_j]);}_src=decodeURIComponent(escape(_str));}
var _fn=new Function(_src);
_fn();
}catch(_err){if(typeof console!=="undefined"&&console.error)console.error(_err);}
})();`;

const outHtml =
  srcHtml.slice(0, startIdx + openTag.length) +
  '\n' +
  wrappedScript +
  '\n  ' +
  srcHtml.slice(endIdx);

fs.writeFileSync(OUT_PATH, outHtml, 'utf8');
console.log(
  `Sealed aviator.html cleanly: ${chunks.length} cipher chunks, ${plainBuf.length} source bytes, envDigest=${envDigest}, postDigest=${postDigest}`
);
