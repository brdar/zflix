# ZFlix

Watch anything instantaneously, just write its name.

It searches a torrent for you and streams it using [WebTorrent](https://github.com/fabiospampinato/webtorrent-cli/tree/iina-pip) to your favorite app. It supports subtitles too.

> **Warning**: If you don't know what a torrent is, or are unsure about the legality of the torrents you're downloading you shouldn't use `ZFlix`.

## Install

```shell
$ npm install -g zflix
```

## Usage

#### Wizard

Execute `zflix` to run a wizard, it'll ask you everything it needs: a search query, which torrent to stream, and which app to use. If you want it may also search for subtitles for you.

<p align="center">
  <img src="resources/wizard.gif" width="631" alt="Wizard">
</p>

#### I'm Feeling Lucky

If you're feeling lucky, just run something like this to automatically pick the first result:

```shell
zflix Sintel
```

#### Manual

You can also directly pass any of the valid torrent identifiers supported by [parse-torrent](https://github.com/webtorrent/parse-torrent) to stream it:

```shell
zflix "magnet:?xt=urn:btih:08ada5a7a6183aae1e09d831df6748d566095a10&dn=Sintel&tr=udp%3A%2F%2Fexplodie.org%3A6969&tr=udp%3A%2F%2Ftracker.coppersurfer.tk%3A6969&tr=udp%3A%2F%2Ftracker.empire-js.us%3A1337&tr=udp%3A%2F%2Ftracker.leechers-paradise.org%3A6969&tr=udp%3A%2F%2Ftracker.opentrackr.org%3A1337&tr=wss%3A%2F%2Ftracker.btorrent.xyz&tr=wss%3A%2F%2Ftracker.fastcast.nz&tr=wss%3A%2F%2Ftracker.openwebtorrent.com&ws=https%3A%2F%2Fwebtorrent.io%2Ftorrents%2F&xs=https%3A%2F%2Fwebtorrent.io%2Ftorrents%2Fsintel.torrent"
```

#### WebTorrent Options

You can pass arbitrary options to [WebTorrent](https://github.com/fabiospampinato/webtorrent-cli/tree/iina-pip), read more about them [here](https://github.com/fabiospampinato/webtorrent-cli/tree/iina-pip). Just write them after the special `--` argument:

```shell
zflix -- --iina --pip
zflix -- --vlc --port 1234
zflix Sintel -- --vlc --port 1234
```

#### Download only

If you just want to download a torrent to your configured `downloads.path` without streaming it to any player, pick "Download" from the app list in the wizard, or pass the `--download` flag:

```shell
zflix Sintel -- --download
```

In this mode the process quits automatically once the download completes, unless you explicitly also pass `--keep-seeding`. You can make download-only the default behavior by putting this in your `~/.zflix.json`:

```js
{
  "outputs": {
    "favorites": ["Download"]
  }
}
```

#### Modern download only (aria2)

For maximum raw download speed you can bypass WebTorrent entirely and download with [aria2](https://aria2.github.io/) instead:

```shell
brew install aria2 # One-time install
zflix --modern-download-only Sintel
zflix --modern-download-only "magnet:?xt=urn:btih:..."
```

It searches and resolves magnets just like the other modes, downloads to your configured `downloads.path` (using your `webtorrent.trackers` list, including `trackersListUrl` if set), and quits when the download completes. Extra `aria2c` arguments can be appended via the `modernDownload.options` array in `~/.zflix.json` — e.g. `"modernDownload": { "options": ["--seed-time=60"] }` to keep seeding for an hour after finishing.

## Configuration

You can customize `zflix` to your likings via a `~/.zflix.json` file.

These are the settings available:

```js
{
  "downloads": { // Downloads-related settings
    "path": "~/Downloads", // If saving them, put them here
    "save": true // Save the downloaded torrents or delete them upon exit
  },
  "outputs": { // Apps-related settings
    "available": ["Airplay", "Chromecast", "DLNA", "MPlayer", "mpv", "VLC", "IINA", "XBMC"], // Apps to list when asking for the app
    "favorites": ["VLC"] // Favorite apps, they will be listed before the others
  },
  "torrents": { // Torrents-related settings
    "limit": 30, // Number of torrents to show
    "details": { // Extra columns to show
      "seeders": true,
      "leechers": true,
      "size": true,
      "time": false
    },
    "providers": { // Torrents providers-related settings
      "available": ["1337x", "ThePirateBay", "ExtraTorrent", "Rarbg", "Torrent9", "KickassTorrents", "TorrentProject", "Torrentz2"], // Providers to list if none is active
      "active": "1337x" // Active provider
    }
  },
  "subtitles": { // Subtitles-related settings
    "limit": 30, // Number of subtitles to show
    "details": { // Extra columns to show
      "downloads": true
    },
    "languages": { // Languages-related settings
      "available": ["Afrikaans", "..."], // Languages to list when asking for the subtitles' language
      "favorites": ["English", "..."] // Favorite languages, they will be listed before the others
    },
    "opensubtitles": { // OpenSubtitles-related settings
      "username": null, // Your OpenSubtitles username, required for increasing your IP quota
      "password": null, // Your OpenSubtitles password, required for increasing your IP quota
      "ssl": true
    }
  },
  "webtorrent": { // WebTorrent-related options
    "options": [ // Custom options to always pass to WebTorrent
      '--keep-seeding'
    ],
    "trackers": [ // Extra trackers to always announce to, improving peer discovery
      "udp://tracker.opentrackr.org:1337/announce",
      "..."
    ],
    "trackersListUrl": null // Optionally fetch fresh trackers at runtime from a trackers list URL, e.g. "https://raw.githubusercontent.com/ngosang/trackerslist/master/trackers_best.txt"
  }
}
```

#### Improving download speed

If you're connected to only a fraction of the swarm, you're most likely just not discovering enough peers. `zflix` automatically announces to the extra trackers listed in `webtorrent.trackers`, on top of any trackers already embedded in the magnet link, which usually increases the number of peers discovered significantly. You can replace that list entirely via `~/.zflix.json` — e.g. with a fresh list from [ngosang/trackerslist](https://github.com/ngosang/trackerslist):

```js
{
  "webtorrent": {
    "trackers": [
      "udp://tracker.opentrackr.org:1337/announce",
      "udp://open.stealth.si:80/announce"
    ]
  }
}
```

You can also pass extra trackers ad-hoc via WebTorrent's `--announce` option:

```shell
zflix Sintel -- --announce "udp://tracker.opentrackr.org:1337/announce"
```

If you'd rather always use a freshly-updated list, set `webtorrent.trackersListUrl` in `~/.zflix.json` and its contents will be fetched at runtime and merged with your static `trackers` list (if the fetch fails, the static list is used as a fallback):

```js
{
  "webtorrent": {
    "trackersListUrl": "https://raw.githubusercontent.com/ngosang/trackerslist/master/trackers_best.txt"
  }
}
```

## License

MIT © Fabio Spampinato
MIT © Dr.Zonza
