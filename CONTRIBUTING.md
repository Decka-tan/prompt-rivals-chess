# Contributing

Thanks for looking. Small pull requests are the easiest to review: one capture, one scene, one bug.

## Set up

```sh
git clone https://github.com/Decka-tan/prompt-rivals-chess
cd prompt-rivals-chess
npm install
npm run dev
```

The game is on http://127.0.0.1:5188 and reloads when you save. The [developer guide](docs/DEVELOPMENT.md) explains how the parts work.

## Good first pull requests

**A new capture.** Add an entry to `GAGS` in [`src/captures.js`](src/captures.js). It gets `c` with the attacker (`c.a`), the victim (`c.v`) and the squares, and the helpers above it (`hit`, `fly`, `over`, `back`) do most of the work. To see yours without waiting for the shuffle, type this in the browser console of the dev server, then take a piece:

```js
__test.gags.force('your-name')
```

**A new scene beside the board.** Add an entry to `ACTS` in [`src/acts.js`](src/acts.js): the fewest players, the most players, and the scene.

**Better lines or a translation fix.** Every text exists in Indonesian and English. The pairs are in [`src/lang.js`](src/lang.js), in `t('Indonesian', 'English')` calls and in `data-en` in `index.html`. Change both.

## Before you open a pull request

- `npm test` and `npm run build` pass. GitHub runs both again.
- A change you can see comes with a screenshot or a short clip, wide and phone size.
- A new route or input on the server gets a hostile case in [`test/safety.test.js`](test/safety.test.js).
- Pictures, sounds and fonts need a licence that allows them here. Write the source in the pull request.

Your contribution is published under the [GPL-3.0](LICENSE), like the rest.

## Bugs

[Open an issue](https://github.com/Decka-tan/prompt-rivals-chess/issues/new) with what you did, what happened, what you expected, and your browser and device. Titles that start with `My move:` belong to the game in the README and are closed by a bot.
