import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
    bindStudyControls,
    studyControlsMobileQuery
} from '../../src/lib/study-controls.js';

const studies = [
    'category-tree/casting-pit/physical-layer',
    'category-tree/casting-pit/information-layer',
    'category-tree/casting-pit/universe-cosmos',
    'category-tree/tree',
    'category-tree/substrate',
    'category-tree/superstrate'
];

function source( path )
{
    return readFileSync( new URL( `../../src/${path}`, import.meta.url ), 'utf8' );
}

function createClassList()
{
    const classes = new Set();
    return {
        contains: ( name ) => classes.has( name ),
        add: ( ...names ) => names.forEach( ( name ) => classes.add( name ) ),
        remove: ( ...names ) => names.forEach( ( name ) => classes.delete( name ) ),
        toggle( name, force )
        {
            if ( force ) classes.add( name );
            else classes.delete( name );
        }
    };
}

function createFixture( mobile )
{
    const documentListeners = new Map();
    const body = { classList: createClassList() };
    const documentRoot = {
        body,
        createElement( tagName )
        {
            const listeners = new Map();
            return {
                tagName,
                attributes: new Map(),
                children: [],
                focused: false,
                removed: false,
                setAttribute( name, value )
                {
                    this.attributes.set( name, String( value ) );
                },
                append( child )
                {
                    this.children.push( child );
                },
                addEventListener( type, listener )
                {
                    listeners.set( type, listener );
                },
                removeEventListener( type, listener )
                {
                    if ( listeners.get( type ) === listener ) listeners.delete( type );
                },
                dispatch( type, event = {} )
                {
                    listeners.get( type )?.( event );
                },
                focus()
                {
                    this.focused = true;
                },
                remove()
                {
                    this.removed = true;
                }
            };
        },
        addEventListener( type, listener )
        {
            documentListeners.set( type, listener );
        },
        removeEventListener( type, listener )
        {
            if ( documentListeners.get( type ) === listener )
            {
                documentListeners.delete( type );
            }
        },
        dispatch( type, event )
        {
            documentListeners.get( type )?.( event );
        }
    };
    const panel = {
        id: '',
        inert: false,
        ownerDocument: documentRoot,
        attributes: new Map(),
        insertedBefore: null,
        setAttribute( name, value )
        {
            this.attributes.set( name, String( value ) );
        },
        removeAttribute( name )
        {
            this.attributes.delete( name );
            if ( name === 'id' ) this.id = '';
        },
        before( element )
        {
            this.insertedBefore = element;
        }
    };
    const matchMedia = ( query ) => {
        assert.equal( query, studyControlsMobileQuery );
        return { matches: mobile };
    };
    return { body, documentRoot, matchMedia, panel };
}

test( 'all six studies share one collapsible controls contract', () => {
    for ( const study of studies )
    {
        const html = source( `${study}/index.html` );
        const main = source( `${study}/main.js` );
        assert.match( html, /class="controls"/i, study );
        assert.match( html, /study-controls\.css/, study );
        assert.match(
            main,
            /import \{ bindStudyControls \} from ['"][^'"]+study-controls\.js['"];/,
            study
        );
        assert.equal(
            Array.from( main.matchAll( /bindStudyControls\(/g ) ).length,
            1,
            study
        );
    }

    const superstrateHtml = source( 'category-tree/superstrate/index.html' );
    const superstrateMain = source( 'category-tree/superstrate/main.js' );
    assert.doesNotMatch( superstrateHtml, /id="controls-toggle"/ );
    assert.doesNotMatch( superstrateMain, /setControlsCollapsed/ );
} );

test( 'study controls open on desktop and collapse on mobile', () => {
    for ( const [ mobile, expectedCollapsed ] of [
        [ false, false ],
        [ true, true ]
    ] )
    {
        const fixture = createFixture( mobile );
        const controls = bindStudyControls( fixture.panel, {
            matchMedia: fixture.matchMedia
        } );
        const toggle = fixture.panel.insertedBefore;
        assert.equal( controls.isCollapsed(), expectedCollapsed );
        assert.equal( fixture.panel.id, 'study-controls' );
        assert.equal( fixture.panel.inert, expectedCollapsed );
        assert.equal(
            fixture.panel.attributes.get( 'aria-hidden' ),
            expectedCollapsed ? 'true' : 'false'
        );
        assert.equal(
            toggle.attributes.get( 'aria-expanded' ),
            expectedCollapsed ? 'false' : 'true'
        );
        assert.equal(
            toggle.attributes.get( 'aria-label' ),
            expectedCollapsed ? 'Show controls' : 'Hide controls'
        );
        assert.equal(
            fixture.body.classList.contains( 'controls-collapsed' ),
            expectedCollapsed
        );
        assert.equal(
            fixture.body.classList.contains( 'controls-expanded' ),
            !expectedCollapsed
        );
        assert.equal(
            fixture.body.classList.contains( 'study-controls-ready' ),
            true
        );
        controls.dispose();
        assert.equal( toggle.removed, true );
        assert.equal( fixture.panel.inert, false );
        assert.equal( fixture.panel.id, '' );
        assert.equal(
            fixture.panel.attributes.has( 'aria-hidden' ),
            false
        );
        assert.equal(
            fixture.body.classList.contains( 'study-controls-ready' ),
            false
        );
        assert.equal(
            fixture.body.classList.contains( 'controls-collapsed' ),
            false
        );
        assert.equal(
            fixture.body.classList.contains( 'controls-expanded' ),
            false
        );
    }
} );

test( 'the shared toggle synchronizes accessibility without owning the scene', () => {
    const fixture = createFixture( true );
    const controls = bindStudyControls( fixture.panel, {
        matchMedia: fixture.matchMedia
    } );
    const toggle = fixture.panel.insertedBefore;
    toggle.dispatch( 'click' );
    assert.equal( controls.isCollapsed(), false );
    assert.equal( fixture.panel.inert, false );
    assert.equal( fixture.panel.attributes.get( 'aria-hidden' ), 'false' );
    assert.equal( toggle.attributes.get( 'aria-expanded' ), 'true' );

    fixture.documentRoot.dispatch( 'keydown', { key: 'Escape' } );
    assert.equal( controls.isCollapsed(), true );
    assert.equal( toggle.focused, true );

    const implementation = source( 'lib/study-controls.js' );
    assert.doesNotMatch(
        implementation,
        /WebGLRenderer|setAnimationLoop|requestAnimationFrame|\.render\(/
    );
} );

test( 'the shared presentation keeps the toggle reachable on a phone', () => {
    const style = source( 'lib/study-controls.css' );
    assert.match(
        style,
        /body\.controls-collapsed \.controls \{[^}]*visibility: hidden;[^}]*pointer-events: none;[^}]*transform: translateX/s
    );
    assert.match(
        style,
        /\.study-controls-toggle \{[^}]*position: fixed;[^}]*left: 0;/s
    );
    assert.match( style, /@media \(max-width: 42rem\)/ );
    assert.match(
        style,
        /body\.study-controls-ready:not\(\.controls-expanded\) \.controls/
    );
    assert.match(
        style,
        /@media \(prefers-reduced-motion: reduce\)[\s\S]*transition: none/
    );
} );
