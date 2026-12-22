// Browser side of run-snippets.mjs: a deliberately plain scene that each snippet improves.
// The names below (scene, camera, renderer, mesh, ground, sun, maps) are the ones methods/ assumes.
import * as THREE from 'three';

const W = 480, H = 270;

function canvasTexture( draw, srgb = false ) {
	const c = document.createElement( 'canvas' ); c.width = c.height = 128;
	const g = c.getContext( '2d' ), img = g.createImageData( 128, 128 );
	for ( let y = 0; y < 128; y ++ ) for ( let x = 0; x < 128; x ++ ) { const p = draw( x / 128, y / 128 ), i = ( y * 128 + x ) * 4; img.data[ i ] = p[ 0 ]; img.data[ i + 1 ] = p[ 1 ]; img.data[ i + 2 ] = p[ 2 ]; img.data[ i + 3 ] = 255; }
	g.putImageData( img, 0, 0 );
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; if ( srgb ) t.colorSpace = THREE.SRGBColorSpace;
	return t;
}
const T = Math.PI * 2;
const h = ( u, v ) => 0.5 + 0.25 * Math.sin( T * 4 * u + Math.sin( T * 3 * v ) * 2 ) + 0.25 * Math.sin( T * 5 * v + Math.sin( T * 2 * u ) * 2 );

function makeScene() {
	const scene = new THREE.Scene(); scene.background = new THREE.Color( 0x8fa3b5 );
	const camera = new THREE.PerspectiveCamera( 45, W / H, 0.1, 200 ); camera.position.set( 0, 2.2, 7 ); camera.lookAt( 0, 0.9, 0 );
	const mesh = new THREE.Mesh( new THREE.SphereGeometry( 1, 96, 64 ), new THREE.MeshStandardMaterial( { color: 0xb5651d } ) ); mesh.position.y = 1; mesh.name = 'mesh';
	const ground = new THREE.Mesh( new THREE.PlaneGeometry( 60, 60, 1, 1 ), new THREE.MeshStandardMaterial( { color: 0x808080 } ) ); ground.rotation.x = - Math.PI / 2; ground.name = 'ground';
	const box = new THREE.Mesh( new THREE.BoxGeometry( 1.4, 1.4, 1.4 ), new THREE.MeshStandardMaterial( { color: 0x4a6a8a } ) ); box.position.set( 2.3, 0.7, - 0.6 ); box.rotation.y = 0.5;
	const far = new THREE.Mesh( new THREE.BoxGeometry( 3, 5, 3 ), new THREE.MeshStandardMaterial( { color: 0x7a5a4a } ) ); far.position.set( - 8, 2.5, - 18 );
	const sun = new THREE.DirectionalLight( 0xffffff, 3 ); sun.position.set( 4, 6, 3 );
	for ( const m of [ mesh, box, far ] ) { m.castShadow = m.receiveShadow = true; }
	ground.receiveShadow = true;
	scene.add( mesh, ground, box, far, sun, new THREE.AmbientLight( 0xffffff, 0.4 ) );
	const e = 1 / 128;
	const maps = {
		map: canvasTexture( ( u, v ) => { const k = h( u, v ); return [ 110 + 80 * k, 70 + 60 * k, 45 + 35 * k ]; }, true ),
		roughnessMap: canvasTexture( ( u, v ) => { const k = 90 + 130 * h( v, u ); return [ k, k, k ]; } ),
		aoMap: canvasTexture( ( u, v ) => { const k = 90 + 165 * h( u, v ); return [ k, k, k ]; } ),
		heightMap: canvasTexture( ( u, v ) => { const k = 255 * h( u, v ); return [ k, k, k ]; } ),
		normalMap: canvasTexture( ( u, v ) => { const dx = ( h( u + e, v ) - h( u - e, v ) ) * 8, dy = ( h( u, v + e ) - h( u, v - e ) ) * 8, l = Math.hypot( dx, dy, 1 ); return [ 127.5 - 127.5 * dx / l, 127.5 + 127.5 * dy / l, 127.5 + 127.5 / l ]; } ),
	};
	return { scene, camera, mesh, ground, sun, maps };
}

async function makeRenderer( kind, gpu ) {
	const r = kind === 'webgpu' ? new THREE.WebGPURenderer( { antialias: true, forceWebGL: ! gpu } ) : new THREE.WebGLRenderer( { antialias: true } );
	r.setSize( W, H ); document.body.replaceChildren( r.domElement );
	if ( r.init ) await r.init();
	return r;
}

function grab( renderer ) {
	const c = document.createElement( 'canvas' ); c.width = W; c.height = H;
	const g = c.getContext( '2d' ); g.drawImage( renderer.domElement, 0, 0, W, H );
	return { url: c.toDataURL(), px: g.getImageData( 0, 0, W, H ).data };
}

window.runBlock = async ( id, kind, gpu ) => {
	// Baseline and snippet get separate renderers so one cannot leak state into the other.
	const a = makeScene(), ra = await makeRenderer( kind, gpu );
	ra.render( a.scene, a.camera ); const before = grab( ra ); ra.dispose();

	const ctx = makeScene(); ctx.renderer = await makeRenderer( kind, gpu );
	const module = await import( `/block/${id}.js` );
	const r = await module.default( ctx );
	let after;
	// A few frames so temporal effects, async compiles and simulations get past their first state.
	for ( let i = 0; i < 6; i ++ ) {
		await new Promise( requestAnimationFrame );
		if ( r.update ) r.update( i / 6, 1 / 60 );
		if ( r.composer ) r.composer.render(); else if ( r.renderPipeline ) r.renderPipeline.render(); else r.renderer.render( r.scene, r.camera );
		after = grab( r.renderer );
	}
	let diff = 0, lo = 255, hi = 0;
	for ( let i = 0; i < after.px.length; i += 4 ) {
		const l = ( after.px[ i ] + after.px[ i + 1 ] + after.px[ i + 2 ] ) / 3; lo = Math.min( lo, l ); hi = Math.max( hi, l );
		diff += Math.abs( after.px[ i ] - before.px[ i ] ) + Math.abs( after.px[ i + 1 ] - before.px[ i + 1 ] ) + Math.abs( after.px[ i + 2 ] - before.px[ i + 2 ] );
	}
	return { before: before.url, after: after.url, diff: diff / ( W * H * 3 * 255 ), blank: hi - lo < 6 };
};
