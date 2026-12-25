/*
 * Glass Cinema: optional light/dark button, and a featured title with a short scene, for Jellyfin 12.
 * SPDX-License-Identifier: GPL-2.0-or-later
 * Add it with the JavaScript Injector plugin. theme.css holds its styles.
 */
(() => {
    'use strict';
    if (window.__gcHero) return;
    window.__gcHero = true;

    const SCENE_SECONDS = 30;
    const SCENE_START = 0.2; // how far into the film the scene begins: early enough to avoid big spoilers

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };

    function button(action, icon, label, extra) {
        const node = el('button', `gc-hero-btn itemAction ${extra}`);
        node.type = 'button';
        node.dataset.action = action;
        const glyph = el('span', `material-icons ${icon}`);
        glyph.setAttribute('aria-hidden', 'true');
        node.append(glyph, el('span', '', label));
        return node;
    }

    function runtime(ticks) {
        const minutes = Math.round(ticks / 6e8);
        return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    }

    function build(item, api) {
        // Jellyfin's own items container handles the clicks, so Play and More Info behave like any card
        const hero = document.createElement('div', 'emby-itemscontainer'); // Jellyfin's polyfill wants the older string form
        hero.className = 'gc-hero';
        Object.assign(hero.dataset, {
            id: item.Id, serverid: item.ServerId, type: item.Type,
            mediatype: item.MediaType || '', isfolder: String(!!item.IsFolder),
            positionticks: String(item.UserData?.PlaybackPositionTicks || 0)
        });

        const art = el('img', 'gc-hero-art');
        art.alt = '';
        art.src = api.getScaledImageUrl(item.Id, {
            type: 'Backdrop', tag: item.BackdropImageTags[0], quality: 85,
            maxWidth: Math.min(2560, Math.round(window.innerWidth * (window.devicePixelRatio || 1)))
        });
        art.onerror = () => hero.remove();

        const title = el('h2', 'gc-hero-title');
        if (item.ImageTags?.Logo) {
            const logo = el('img');
            logo.alt = item.Name;
            logo.onerror = () => { title.textContent = item.Name; };
            logo.src = api.getScaledImageUrl(item.Id, { type: 'Logo', tag: item.ImageTags.Logo, maxWidth: 920 });
            title.append(logo);
        } else {
            title.textContent = item.Name;
        }

        const meta = el('p', 'gc-hero-meta');
        if (item.ProductionYear) meta.append(el('span', '', String(item.ProductionYear)));
        if (item.OfficialRating) meta.append(el('span', 'gc-hero-rating', item.OfficialRating));
        if (item.RunTimeTicks && item.Type === 'Movie') meta.append(el('span', '', runtime(item.RunTimeTicks)));
        if (item.Genres?.length) meta.append(el('span', '', item.Genres.slice(0, 2).join(', ')));

        const actions = el('div', 'gc-hero-actions');
        const started = item.UserData?.PlaybackPositionTicks > 0;
        actions.append(
            button('resume', 'play_arrow', started ? 'Resume' : 'Play', 'gc-hero-play'),
            button('link', 'info_outline', 'More Info', '')
        );

        const body = el('div', 'gc-hero-body');
        body.append(title, meta);
        if (item.Overview) body.append(el('p', 'gc-hero-text', item.Overview));
        body.append(actions);
        hero.append(art, body);
        return hero;
    }

    // Plays a short muted scene over the artwork. Nothing is reported to Jellyfin, so watch history is untouched.
    async function playScene(hero, item, api) {
        let source = item;
        if (item.Type === 'Series') {
            const { Items } = await api.getItems(api.getCurrentUserId(), {
                ParentId: item.Id, IncludeItemTypes: 'Episode', Recursive: true,
                ParentIndexNumber: 1, SortBy: 'IndexNumber', Limit: 1
            });
            source = Items[0];
        }
        if (!source?.RunTimeTicks || !hero.isConnected) return;

        const session = `gc${Date.now()}`;
        const video = el('video', 'gc-hero-art');
        Object.assign(video, { muted: true, playsInline: true, autoplay: true });
        video.setAttribute('aria-hidden', 'true');
        video.style.cssText = 'opacity:0;transition:opacity 1s';

        const stopButton = el('button', 'gc-hero-btn');
        stopButton.type = 'button';
        stopButton.title = 'Stop scene';
        stopButton.setAttribute('aria-label', 'Stop scene');
        stopButton.style.cssText = 'position:absolute;z-index:1;right:var(--gc-gutter);bottom:13vh;padding:0 .7em';
        const glyph = el('span', 'material-icons stop');
        glyph.setAttribute('aria-hidden', 'true');
        stopButton.append(glyph);

        let stopped = false;
        let timer;
        const onHidden = () => document.hidden && stop();
        const watcher = new IntersectionObserver(([entry]) => {
            if (entry.intersectionRatio < 0.3) stop();
        }, { threshold: 0.3 });

        function stop() {
            if (stopped) return;
            stopped = true;
            clearTimeout(timer);
            watcher.disconnect();
            document.removeEventListener('visibilitychange', onHidden);
            stopButton.remove();
            video.style.opacity = '0';
            setTimeout(() => {
                video.removeAttribute('src');
                video.load();
                video.remove();
                api.stopActiveEncodings(session).catch(() => { /* already ended */ });
            }, 1000);
        }

        video.onplaying = () => {
            if (stopped || timer) return;
            video.style.opacity = '1';
            hero.append(stopButton);
            timer = setTimeout(stop, SCENE_SECONDS * 1000);
        };
        video.onerror = video.onended = stop;
        stopButton.onclick = stop;
        document.addEventListener('visibilitychange', onHidden);

        // Jellyfin copies H.264 files as they are within these limits and converts anything else
        video.src = api.getUrl(`Videos/${source.Id}/stream.mp4`, {
            Static: false, VideoCodec: 'h264', AudioCodec: 'aac', MaxWidth: 1920, VideoBitRate: 12000000,
            MaxVideoBitDepth: 8, StartTimeTicks: Math.floor(source.RunTimeTicks * SCENE_START),
            DeviceId: api.deviceId(), PlaySessionId: session, ApiKey: api.accessToken()
        });
        hero.querySelector('.gc-hero-art').after(video);
        watcher.observe(hero);
    }

    async function addHero(tab) {
        const api = window.ApiClient;
        const userId = api?.getCurrentUserId();
        if (!userId || tab.dataset.gcHero) return;
        tab.dataset.gcHero = '1';
        try {
            const { Items } = await api.getItems(userId, {
                IncludeItemTypes: 'Movie,Series', Recursive: true, SortBy: 'Random', Limit: 1,
                ImageTypes: 'Backdrop', ImageTypeLimit: 1, EnableImageTypes: 'Backdrop,Logo',
                Filters: 'IsUnplayed', Fields: 'Overview,Genres', EnableTotalRecordCount: false
            });
            if (!Items[0]?.BackdropImageTags?.length) return;
            const hero = build(Items[0], api);
            tab.prepend(hero);
            if (matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) return;
            await new Promise(resolve => setTimeout(resolve, 2500));
            if (!document.hidden) await playScene(hero, Items[0], api);
        } catch (err) {
            console.warn('[Glass Cinema] featured title not loaded', err);
        }
    }

    const MODE_KEY = 'gc-mode';
    const root = document.documentElement;

    function setMode(mode) {
        root.dataset.gcMode = mode;
        try { localStorage.setItem(MODE_KEY, mode); } catch { /* private window: lasts until reload */ }
    }
    try { root.dataset.gcMode = localStorage.getItem(MODE_KEY) || 'dark'; } catch { /* stays dark */ }

    // Sits beside Search and borrows its classes, so it matches the other top bar buttons
    function addModeButton() {
        const search = document.querySelector('.MuiAppBar-root .MuiIconButton-root[href*="search"]');
        if (!search || document.querySelector('.gc-mode')) return;
        const node = el('button', `${search.className.replace('Mui-disabled', '')} gc-mode`);
        const glyph = el('span');
        glyph.setAttribute('aria-hidden', 'true');
        node.type = 'button';
        node.append(glyph);
        const label = () => {
            const light = root.dataset.gcMode === 'light';
            glyph.className = `material-icons ${light ? 'brightness_2' : 'wb_sunny'}`;
            node.title = light ? 'Dark mode' : 'Light mode';
            node.setAttribute('aria-label', node.title);
        };
        node.onclick = () => {
            setMode(root.dataset.gcMode === 'light' ? 'dark' : 'light');
            label();
        };
        label();
        search.before(node);
    }

    let queued = false;
    function check() {
        queued = false;
        // TVs keep Jellyfin's own home page: their remote navigation expects only its rows
        if (root.classList.contains('layout-tv')) return;
        addModeButton();
        const tab = document.querySelector('.homePage:not(.hide) #homeTab:not([data-gc-hero])');
        if (tab) addHero(tab);
    }
    new MutationObserver(() => {
        if (!queued) {
            queued = true;
            setTimeout(check, 100);
        }
    }).observe(document.body, { childList: true, subtree: true });
    check();
})();
