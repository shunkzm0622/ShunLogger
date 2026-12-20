import fs from 'node:fs';
// Keep Pages on /ShunLogger/ while resolving CSS, icons and the worker from dist/.
const source=fs.readFileSync('dist/index.html','utf8');
fs.writeFileSync('index.html',source.replace('<head>','<head>\n<base href="./dist/">\n<meta name="shun-host" content="pages">'));
