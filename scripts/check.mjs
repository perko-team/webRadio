// Structure check: required fields, duplicate techniques, broken links, characters, SKILL.md limits.
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve( import.meta.dirname, '..' ), bad = [], seen = new Map();
const list = d => fs.readdirSync( path.join( root, d ) ).filter( f => f.endsWith( '.md' ) ).map( f => path.join( d, f ) );
const files = [ 'SKILL.md', ...[ 'knowledge', 'methods', 'references', 'examples', 'tests' ].flatMap( list ) ];
const FIELDS = [ 'Does', 'Use when', 'Fixes', 'Needs', 'Steps', 'Parameters', 'Performance', 'Mistakes' ];
for ( const f of files ) {
	const text = fs.readFileSync( path.join( root, f ), 'utf8' ), prose = text.replace( /```[\s\S]*?```/g, '' );
	if ( /[\u2013\u2014]/.test( text ) ) bad.push( `${f}: long dash` );
	if ( ( text.match( /```/g ) ?? [] ).length % 2 ) bad.push( `${f}: unclosed code fence` );
	for ( const [ , link ] of prose.matchAll( /\]\((?!https?:)([^)#]+)[^)]*\)/g ) ) if ( ! fs.existsSync( path.join( root, path.dirname( f ), link ) ) ) bad.push( `${f}: broken link ${link}` );
	if ( f.startsWith( 'methods' ) && ! f.endsWith( 'README.md' ) ) {
		const contents = text.match( /^Contents: (.*)$/m )?.[ 1 ].split( ' · ' ) ?? [];
		const sections = text.split( /^## /m ).slice( 1 ).map( s => [ s.split( '\n' )[ 0 ], s ] );
		if ( contents.join() !== sections.map( s => s[ 0 ] ).join() ) bad.push( `${f}: Contents line differs from headings` );
		for ( const [ name, body ] of sections ) {
			for ( const k of FIELDS ) if ( ! body.includes( `**${k}:**` ) ) bad.push( `${f} / ${name}: missing ${k}` );
			if ( ! body.includes( '```js' ) ) bad.push( `${f} / ${name}: no code` );
			if ( seen.has( name.toLowerCase() ) ) bad.push( `${f} / ${name}: duplicate of ${seen.get( name.toLowerCase() )}` ); seen.set( name.toLowerCase(), f );
		}
		if ( ! fs.readFileSync( path.join( root, 'methods/README.md' ), 'utf8' ).includes( path.basename( f ) ) ) bad.push( `${f}: not in methods/README.md` );
	}
}
const all = fs.readdirSync( path.join( root, 'methods' ) ).map( f => f.replace( '.md', '' ) );
const map = fs.readFileSync( path.join( root, 'knowledge/intent-map.md' ), 'utf8' ) + fs.readFileSync( path.join( root, 'knowledge/terminology.md' ), 'utf8' );
for ( const [ , l ] of map.matchAll( /Methods?(?: for all)?: ([^\n]*)/g ) ) for ( const [ , file, section ] of l.matchAll( /\b([a-z]+(?:-[a-z]+)+|lighting|shadows|water|performance)\b(?: \(([^)]*)\))?/g ) ) {
	if ( ! all.includes( file ) ) { if ( file.includes( '-' ) && ! /^(blue-hour)$/.test( file ) ) bad.push( `knowledge: unknown method ${file}` ); continue; }
}
const skill = fs.readFileSync( path.join( root, 'SKILL.md' ), 'utf8' ), desc = skill.match( /^description: (.*)$/m )[ 1 ];
if ( skill.split( '\n' ).length > 500 ) bad.push( 'SKILL.md: over 500 lines' );
if ( desc.length > 1024 ) bad.push( `SKILL.md: description ${desc.length} > 1024 characters` );
if ( /[<>]/.test( desc ) ) bad.push( 'SKILL.md: angle brackets in description' );
console.log( bad.length ? bad.join( '\n' ) : `ok: ${files.length} files, ${seen.size} techniques` ); process.exit( bad.length ? 1 : 0 );
