# What the site's scripts and styles allow for

The site has to work without JavaScript, on paper, in forced colours, with storage blocked and after Back, and it must never flash or jump while loading. Much of `apps/site/src` looks redundant until you know which of these it is for. The parts of Starlight it relies on are listed in [the site's README](../../apps/site/README.md#starlight).

## Before the first paint

- **Inline scripts restore the reader's choices.** The one in `components/page-setup.astro` sets the Toolchain and theme, the switcher's marks the right Toolchain, and the sidebar's opens the right groups. A bundled script runs after the first paint, so each choice would flash.
- **The sidebar's script replaces Starlight's**, which would close the current page's group again if it was closed before.
- **`data-restoring` turns the groups' transition off** while the sidebar is restored. While a section grows, the pane can't scroll as far.
- **A reader can choose a Toolchain before the bundled script runs**, so it looks for a choice already made.
- **The sidebar has `overflow-anchor: none`.** Until the code font loads, rows with code can have another height, and when it arrives the browser's scroll anchoring would move the pane a few pixels from where the reader left it.
- **`scrollbar-gutter: stable`** is set because opening search hides the scrollbar, which would move the page.

## Back

Back can show a page exactly as it was left, from the browser's cache, without running its scripts again.

- The theme, Toolchain and sidebar are read from storage again on `pageshow`, because another page may have changed them.
- The search dialog and the phone menu close on `pagehide`. Otherwise they would still cover the page.
- The Toolchain inputs have `autocomplete="off"`, so that the browser doesn't restore an older choice.
- The sidebar is saved on `toggle` and `scrollend`, and again on `pagehide`. The events come a moment late, so a quick reader could leave before them. `pagehide` alone isn't enough, because the page Back returns to can read the state before it's saved.

## The sidebar's position

- The pane stays where the reader left it. On another page than then, it also brings the current page's link into view, if its section is open.
- On phones the pane is a closed menu. It can't scroll while closed and has no position of its own, so it's placed when it opens, and the last position is kept.
- Docs and Conventions each keep their own state. Saving writes only the groups on the page, so with one shared state a docs page would close every Convention section.
- The script finds the current page with `[aria-current="page"]`, because the links to the two parts use `aria-current="true"`.
- The 404 page is in neither part. It has no sidebar, and its header marks no part.

## When something is missing

- **JavaScript:** `data-toolchain` is missing from the root element. Every Toolchain is then shown, each with its name, and the switcher, search and theme button are hidden. The theme follows the system.
- **Storage:** reading or writing it can throw. Choices then last until the next page, and only the current page's group is open. The empty `catch` blocks are deliberate.
- **A wide window:** beside the sidebar, less than 64rem leaves too little for the text, so headings move out of the margin. On phones the header has no room for the GitHub link, so it's in the menu, with the links to Docs and Conventions. A page without a sidebar has no menu, so there GitHub stays in the header, and the other two get a second row. The header grows when larger text needs more rows, because a fixed height would push the first one off the screen.

## Paper and forced colours

- Paper is light, whatever the theme. The switcher is hidden, so each panel shows its Toolchain's name.
- Forced colours show borders that are otherwise transparent, so those are set to `Canvas`.
- The search field shows focus with the line under the bar, not an outline. Forced colours give that line the same colour with and without focus, so the outline comes back there.
- Links in the sidebar have their focus outline inside, because the section clips whatever is outside it.

## Search

- Starlight writes Pagefind's index to `/pagefind` when the site is built, so there is none in `astro dev`.
- **A search with no results is tried again on a new instance.** When part of its index fails to load, Pagefind finds nothing and doesn't say why, and after a new version of the site the results it finds can be gone. A new instance reads everything from the start and fails if the site can't be reached, so only its answer counts. If it finds something, it takes over.
- A browser remembers a failed import by its address, so each new try gets another one (`?retry=1`).
- Opening search loads Pagefind early. If that fails, the first search tries again and says so.
- Excerpts are set as HTML, because Pagefind escapes the page's text and adds only `<mark>`.
- Screen readers announce only what changes in a region that was already there. So the status line stays on the page while it's empty, and every outcome has a message.
- The browser's own clear button is hidden, because "Close" is beside it and Escape clears the field too.
- With Caps Lock on, the shortcut's key is `K`. A held key repeats, and would open and close search over and over, so repeats are ignored, but still stop the browser's own action.

## The Coverage table

- **"Gaps only" counts the Toolchains whose column headings are visible.** On a small screen that's one, elsewhere three. The script asks the browser instead of repeating the breakpoint, which is only in the CSS. It asks again when the window's size or `data-toolchain` changes, which also covers Back.
- **The filter runs again on every `pageshow`**, because the browser can restore the controls after the script has run.
- **Without JavaScript, a small screen stacks the cells**, each with its Toolchain's name, because there's no switcher to choose one. The headings are then hidden only visually, so that screen readers keep them.
- **Paper shows every Toolchain**, whatever its width, because a reader can't switch there. Rows that are filtered out stay hidden, and the status line says how many are shown.
- **Search skips the table**, or this page would turn up for almost every Convention, often above the Convention's own page. The words around the table are still found.
- **The column headings stick below the site's header.** The page's scroll padding grows by their height, or they would cover a focused link.

## The landing page

- **It's its own HTML document, not a Starlight page.** Starlight would add its styles and its table of contents script, and the page uses neither. So the layout repeats what other pages get from Starlight: the skip link, the sticky header and a reset.
- **The reset has no specificity and only applies to this page.** Our components were written on top of Starlight's reset, so they need one here too, but their own styles have to win.
- **Its wider margin column is set on `body`.** Set on the root element, it would compete with the default in `variables.css`, and the build decides which of the two comes last.
- **The command isn't inside its copy button.** Without JavaScript the button is hidden and the command has to stay, and text in a button can't be selected.
- **The status under a copy button is always there**, empty until something is copied, so that screen readers announce it. It's emptied again after two seconds, or a second copy would change nothing and stay silent.
- **Search skips the page**, because it isn't marked with `data-pagefind-body`. It repeats the title of every Convention.

## Pages

- **The site checks again for two files that make the same page**, such as `biome.md` and `biome.mdx`, whenever Astro stores one. Astro checks earlier, when it reads a file, and can read both before it has stored either. Then it misses the pair, keeps one of the two and builds. How often depends on the Markdown settings.

## Layout

- Starlight's styles are in cascade layers, so ours win without `!important`. It puts a margin above every block that follows another, which margin rows reset.
- A Convention's number, such as 1.7, is its place in the list. It changes when a Convention is added, so nothing links to it.
- The `starlight-theme` key is Starlight's own. For auto, it has to be missing.
