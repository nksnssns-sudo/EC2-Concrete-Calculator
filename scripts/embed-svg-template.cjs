const fs = require('node:fs');
const svg = fs.readFileSync('docs/EC2-szablon-wywolania-v8.svg', 'utf8');
fs.writeFileSync('src/template.js', "// Generated from docs/EC2-szablon-wywolania-v8.svg by scripts/embed-svg-template.cjs.\n(function(root){ root.EC2Template = "+JSON.stringify(svg)+"; })(globalThis);\n");
