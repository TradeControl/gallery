export const studyControlsMobileQuery = '(max-width: 42rem)';

export function bindStudyControls( panel, options = {} )
{
    if ( !panel?.ownerDocument )
    {
        throw new TypeError( 'Study controls require a panel in a document.' );
    }

    const documentRoot = panel.ownerDocument;
    const body = documentRoot.body;
    const matchMedia = options.matchMedia
        ?? globalThis.matchMedia?.bind( globalThis )
        ?? ( () => ( { matches: false } ) );

    if ( !body ) throw new Error( 'Study controls require a document body.' );

    const assignedPanelId = !panel.id;
    if ( assignedPanelId ) panel.id = 'study-controls';

    const toggle = documentRoot.createElement( 'button' );
    toggle.type = 'button';
    toggle.className = 'study-controls-toggle';
    toggle.setAttribute( 'aria-controls', panel.id );

    const glyph = documentRoot.createElement( 'span' );
    glyph.setAttribute( 'aria-hidden', 'true' );
    toggle.append( glyph );
    panel.before( toggle );

    let collapsed = false;

    function setCollapsed( nextCollapsed )
    {
        collapsed = Boolean( nextCollapsed );
        body.classList.toggle( 'controls-collapsed', collapsed );
        body.classList.toggle( 'controls-expanded', !collapsed );
        panel.inert = collapsed;
        panel.setAttribute( 'aria-hidden', collapsed ? 'true' : 'false' );
        toggle.setAttribute( 'aria-expanded', collapsed ? 'false' : 'true' );
        const label = collapsed ? 'Show controls' : 'Hide controls';
        toggle.setAttribute( 'aria-label', label );
        toggle.title = label;
        glyph.textContent = collapsed ? '\u203a' : '\u2039';
    }

    function toggleCollapsed()
    {
        setCollapsed( !collapsed );
    }

    function collapseOnEscape( event )
    {
        if ( event.key !== 'Escape' || collapsed ) return;
        setCollapsed( true );
        toggle.focus();
    }

    toggle.addEventListener( 'click', toggleCollapsed );
    documentRoot.addEventListener( 'keydown', collapseOnEscape );
    setCollapsed( matchMedia( studyControlsMobileQuery ).matches );
    body.classList.add( 'study-controls-ready' );

    return Object.freeze( {
        isCollapsed: () => collapsed,
        setCollapsed,
        toggle,
        dispose()
        {
            toggle.removeEventListener( 'click', toggleCollapsed );
            documentRoot.removeEventListener( 'keydown', collapseOnEscape );
            toggle.remove();
            body.classList.remove(
                'study-controls-ready',
                'controls-collapsed',
                'controls-expanded'
            );
            panel.inert = false;
            panel.removeAttribute( 'aria-hidden' );
            if ( assignedPanelId ) panel.removeAttribute( 'id' );
        }
    } );
}
