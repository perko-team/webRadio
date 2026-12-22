// Renders one HTML page headless and reports console errors.
// node scripts/shot.mjs --three <path to node_modules/three> --page <file.html> --out <file.png> [--wait ms]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, join, extname, normalize } from 'node:path';
import { createRequire } from 'node:module';
const arg = ( n, d ) => { const i = process.argv.indexOf( '--' + n ); return i < 0 ? d : process.argv[ i + 1 ]; };
const three = resolve( arg( 'three', 'node_modules/three' ) ), page = resolve( arg( 'page' ) ), out = resolve( arg( 'out', 'shot.png' ) );
const type = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer( async ( req, res ) => {
	const url = decodeURIComponent( new URL( req.url, 'http://x' ).pathname );
	const file = url === '/' ? page : url.startsWith( '/three/' ) ? join( three, normalize( url.slice( 6 ) ) ) : null;
	try { const body = await readFile( file ); res.writeHead( 200, { 'content-type': type[ extname( file ) ] ?? 'application/octet-stream' } ); res.end( body ); } catch { res.writeHead( 404 ).end(); }
} ).listen( 0, '127.0.0.1' );
await new Promise( r => server.once( 'listening', r ) );
const { chromium } = createRequire( import.meta.url )( 'playwright' );
const browser = await chromium.launch( { args: [ '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ] } );
const tab = await browser.newPage( { viewport: { width: 960, height: 540 } } ), problems = [];
tab.on( 'pageerror', e => problems.push( e.message ) );
tab.on( 'console', m => { if ( [ 'error', 'warning' ].includes( m.type() ) && ! /GPU stall|favicon|404|WebGPU is not available/.test( m.text() ) ) problems.push( m.text() ); } );
await tab.goto( `http://127.0.0.1:${ server.address().port }/` ); await tab.waitForTimeout( Number( arg( 'wait', 6000 ) ) );
await tab.screenshot( { path: out, timeout: 90000 } ); await browser.close(); server.close();
console.log( problems.length ? 'PROBLEMS\n' + [ ...new Set( problems ) ].join( '\n' ).slice( 0, 3000 ) : 'clean' ); process.exit( problems.length ? 1 : 0 );
