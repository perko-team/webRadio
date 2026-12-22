#!/usr/bin/env node
// Runs every ```js run=webgl|webgpu block found in methods/ and examples/ in headless Chromium.
// A block passes when it throws nothing, logs no error/warning, renders a non-blank frame
// and visibly changes the baseline scene (unless it is tagged `same-look`).
//
//   npm i three@<version> playwright      (anywhere; pass --three <dir> if not in node_modules)
//   node scripts/run-snippets.mjs [--three path/to/node_modules/three] [--only text] [--out dir] [--jobs n]
//
// `run=webgpu` blocks run on WebGPURenderer with its WebGL 2 backend unless --webgpu is given,
// because most headless machines expose no WebGPU adapter.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
const arg = ( name, fallback ) => { const i = process.argv.indexOf( '--' + name ); return i < 0 ? fallback : process.argv[ i + 1 ]; };
const threeDir = path.resolve( arg( 'three', path.join( process.cwd(), 'node_modules/three' ) ) );
const only = arg( 'only', '' ), out = arg( 'out', '' ), jobs = Number( arg( 'jobs', 3 ) );
const realWebGPU = process.argv.includes( '--webgpu' );
const require = createRequire( import.meta.url );
let chromium;
try { ( { chromium } = require( 'playwright' ) ); } catch { ( { chromium } = createRequire( process.cwd() + '/' )( 'playwright' ) ); }

if ( ! fs.existsSync( threeDir + '/package.json' ) ) { console.error( 'three not found at ' + threeDir + ' - pass --three' ); process.exit( 2 ); }
const version = JSON.parse( fs.readFileSync( threeDir + '/package.json' ) ).version;

const blocks = [];
for ( const dir of [ 'methods', 'examples' ] ) for ( const file of fs.readdirSync( path.join( root, dir ) ).filter( f => f.endsWith( '.md' ) ).sort() ) {
	const text = fs.readFileSync( path.join( root, dir, file ), 'utf8' );
	const re = /^(#{2,4} .*)$|^```js run=(webgl|webgpu)([^\n]*)\n([\s\S]*?)^```/gm;
	let heading = '', m, n = 0;
	while ( ( m = re.exec( text ) ) ) {
		if ( m[ 1 ] ) { heading = m[ 1 ].replace( /^#+ /, '' ); continue; }
		n ++;
		blocks.push( { id: `${file.replace( '.md', '' )}-${n}`, file: `${dir}/${file}`, heading, kind: m[ 2 ], tags: m[ 3 ].trim().split( /\s+/ ), code: m[ 4 ] } );
	}
}
const todo = blocks.filter( b => ( b.id + ' ' + b.heading ).toLowerCase().includes( only.toLowerCase() ) );

const wrap = ( code ) => {
	const imports = [];
	const body = code.replace( /^import[\s\S]*?from\s+'[^']+';?[ \t]*$/gm, s => { if ( ! /\* as THREE/.test( s ) ) imports.push( s ); return ''; } );
	const names = [ 'composer', 'renderPipeline', 'update', 'renderer', 'camera', 'scene' ];
	return `import * as THREE from 'three';\n${imports.join( '\n' )}
export default async ( ctx ) => { const { scene, camera, renderer, mesh, ground, sun, maps } = ctx;
return await ( async () => {\n${body}\nreturn { ${names.map( n => `${n}: typeof ${n} === 'undefined' ? null : ${n}` ).join( ', ' )} }; } )(); };`;
};

const page_html = ( kind ) => `<!doctype html><body style="margin:0"><script type="importmap">${JSON.stringify( { imports: {
	'three': kind === 'webgpu' ? '/three/build/three.webgpu.js' : '/three/build/three.module.js',
	'three/webgpu': '/three/build/three.webgpu.js', 'three/tsl': '/three/build/three.tsl.js', 'three/addons/': '/three/examples/jsm/' } } )}</script>
<script type="module" src="/harness.js"></script>`;

const types = { '.js': 'text/javascript', '.html': 'text/html', '.wasm': 'application/wasm', '.json': 'application/json' };
const server = http.createServer( ( req, res ) => {
	const url = new URL( req.url, 'http://x' );
	const send = ( type, body ) => { res.writeHead( 200, { 'content-type': type } ); res.end( body ); };
	if ( url.pathname === '/page' ) return send( 'text/html', page_html( url.searchParams.get( 'kind' ) ) );
	if ( url.pathname === '/harness.js' ) return send( 'text/javascript', fs.readFileSync( path.join( root, 'scripts/harness.js' ) ) );
	if ( url.pathname.startsWith( '/block/' ) ) return send( 'text/javascript', wrap( blocks.find( b => b.id === url.pathname.slice( 7, - 3 ) ).code ) );
	if ( url.pathname.startsWith( '/three/' ) ) {
		const file = path.join( threeDir, path.normalize( url.pathname.slice( 7 ) ) );
		if ( file.startsWith( threeDir ) && fs.existsSync( file ) ) return send( types[ path.extname( file ) ] || 'application/octet-stream', fs.readFileSync( file ) );
	}
	if ( url.pathname === '/favicon.ico' ) return send( 'image/x-icon', '' );
	res.writeHead( 404 ); res.end();
} ).listen( 0 );
await new Promise( r => server.once( 'listening', r ) );
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch( { executablePath: process.env.CHROMIUM_PATH || undefined, args: realWebGPU ? [ '--enable-unsafe-webgpu' ] : [] } );
if ( out ) fs.mkdirSync( out, { recursive: true } );
// Driver chatter that says nothing about the snippet itself.
const ignore = /GPU stall due to ReadPixels|GL Driver Message|Automatic fallback to software WebGL/;
const results = [];
const queue = [ ...todo ];
await Promise.all( Array.from( { length: jobs }, async () => {
	while ( queue.length ) {
		const b = queue.shift(), problems = [];
		const page = await browser.newPage( { viewport: { width: 480, height: 270 } } );
		page.on( 'console', m => { if ( [ 'error', 'warning' ].includes( m.type() ) && ! ignore.test( m.text() ) ) problems.push( m.text().slice( 0, 400 ) ); } );
		page.on( 'pageerror', e => problems.push( String( e ).slice( 0, 400 ) ) );
		let r = {};
		const t0 = Date.now();
		try {
			await page.goto( `${base}/page?kind=${b.kind}` );
			await page.waitForFunction( () => window.runBlock, null, { timeout: 30000 } );
			r = await Promise.race( [ page.evaluate( ( [ id, kind, gpu ] ) => window.runBlock( id, kind, gpu ), [ b.id, b.kind, realWebGPU ] ),
				new Promise( ( _, no ) => setTimeout( () => no( new Error( 'timeout after 90 s' ) ), 90000 ) ) ] );
			if ( r.blank ) problems.push( 'frame is blank' );
			if ( r.diff < 0.001 && ! b.tags.includes( 'same-look' ) ) problems.push( `no visible change against the baseline (diff ${r.diff.toFixed( 4 )})` );
			if ( out ) for ( const k of [ 'before', 'after' ] ) fs.writeFileSync( path.join( out, `${b.id}-${k}.png` ), Buffer.from( r[ k ].split( ',' )[ 1 ], 'base64' ) );
		} catch ( e ) { problems.push( String( e.message || e ).slice( 0, 400 ) ); }
		await page.close();
		results.push( { b, problems, diff: r.diff } );
		console.log( `${problems.length ? 'FAIL' : 'ok  '} ${b.id}  ${b.heading}  [${b.kind}] diff=${( r.diff ?? 0 ).toFixed( 3 )} ${( ( Date.now() - t0 ) / 1000 ).toFixed( 1 )}s` );
		for ( const p of new Set( problems ) ) console.log( '       ' + p.replace( /\n/g, '\n       ' ) );
	}
} ) );
await browser.close(); server.close();
const failed = results.filter( r => r.problems.length ).length;
console.log( `\nthree ${version}: ${results.length - failed}/${results.length} snippets pass` );
process.exit( failed ? 1 : 0 );
