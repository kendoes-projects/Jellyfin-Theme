# Glass Cinema for Jellyfin

A streaming-style theme for Jellyfin 12, built from the look of [Glass Theme for Unraid](https://github.com/kendoes-projects/Unraid-Glass-Theme): frosted glass panels, artwork-first pages and a changeable accent colour.

![Home](screenshots/home.webp)

![Light mode](screenshots/light.webp)

## Install

**1. The theme**

1. In Jellyfin, open **Dashboard → Branding**.
2. Copy anything already in the **Custom CSS code** box somewhere safe.
3. Paste this in as the first line, save, and hard-refresh the browser (Ctrl+Shift+R):

   ```css
   @import url("https://cdn.jsdelivr.net/gh/kendoes-projects/Jellyfin-Theme@main/theme.css");
   ```

Updates arrive by themselves, usually within a day. To avoid relying on jsDelivr, paste in the whole of `theme.css` instead.

Keep Jellyfin's own theme on **Dark** (your profile → Display → Theme).

**2. The light/dark button and featured title (optional)**

1. In **Dashboard → Plugins**, add this plugin repository:
   `https://raw.githubusercontent.com/n00bcodr/jellyfin-plugins/main/12/manifest.json`
2. Install **JavaScript Injector** and restart Jellyfin.
3. Open its settings, add a script, paste in the whole of `hero.js`, enable it and save. Refresh the browser.

A sun/moon button appears beside Search and switches between light and dark. Each browser remembers its own choice, and the video player always stays dark.

The featured title picks a random unwatched movie or show that has a backdrop, once each time Jellyfin loads. After a moment the artwork fades into a 30-second muted scene from the movie, or from the first episode of a show. It stops when you scroll away, switch tabs or press the stop button, and it never touches your watch history. `SCENE_SECONDS` and `SCENE_START` at the top of the file change its length and starting point. JavaScript Injector is a third-party plugin; the theme works without it.

## Change the accent colour

Add this below the theme in the Custom CSS code box:

```css
:root { --gc-accent: #0091FF; }
```

## Good to know

- LG and Samsung TVs get a simpler version: solid panels instead of blur, no featured title, and a white outline on the selected card.
- Works in browsers and in apps that show Jellyfin's web pages. Android TV, Roku and Swiftfin draw their own screens and ignore custom CSS. Jellyfin 12's admin Dashboard ignores it too.
- The Inter font loads from the public Glass Theme repo through jsDelivr. Without internet access, the font falls back to Jellyfin's.
- To undo everything, empty the Custom CSS code box and remove the script.

Tested with Jellyfin Web 12.4 in Chrome, at desktop and phone sizes. The screenshots use made-up titles and artwork.

## License

GPL-2.0-or-later, the same as Glass Theme. See [LICENSE](LICENSE). Not affiliated with Jellyfin or any streaming service.
