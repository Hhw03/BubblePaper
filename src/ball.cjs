const fs=require('fs'),sharp=require('sharp');
let logo=fs.readFileSync('src/logo.svg','utf8').replace('<svg ','<svg x="26" y="25" width="110" height="110" ');
let svg='<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="disc" cx=".32" cy=".23" r=".86"><stop stop-color="#fff"/><stop offset=".65" stop-color="#e3f0ff"/><stop offset="1" stop-color="#99bdff"/></radialGradient></defs><circle cx="80" cy="80" r="80" fill="url(#disc)"/><circle cx="80" cy="80" r="77" fill="none" stroke="#fff" stroke-width="3"/>'+logo+'</svg>';
sharp(Buffer.from(svg)).resize(128).png().toFile('build/icon.png').catch(e=>{console.error(e);process.exitCode=1})
