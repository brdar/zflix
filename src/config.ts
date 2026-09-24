/* IMPORT */

import * as _ from "lodash";
import * as fs from "fs";
import * as JSON5 from "json5";
import localeCode from "locale-code";
import * as os from "os";
import * as osLocale from "os-locale";
import * as path from "path";
import { colors } from "./tiny-colors";
import prompt from "inquirer-helpers";

/* CONFIG */

const Config = {
  localConfigPath: path.join(os.homedir(), ".zflix.json"),
  downloads: {
    path: path.join(os.homedir(), "Downloads"),
    save: true,
  },
  outputs: {
    supported: [
      "Airplay",
      "Chromecast",
      "DLNA",
      "MPlayer",
      "mpv",
      "omx",
      "VLC",
      "IINA",
      "XBMC",
      "stdout",
    ],
    available: [
      "Download",
      "Airplay",
      "Chromecast",
      "DLNA",
      "MPlayer",
      "mpv",
      "VLC",
      "IINA",
      "XBMC",
    ],
    favorites: ["VLC"],
  },
  torrents: {
    limit: 30,
    details: {
      seeders: true,
      leechers: true,
      size: true,
      time: false,
    },
    providers: {
      available: [
        "1337x",
        "ThePirateBay",
        "ExtraTorrent",
        "Rarbg",
        "Torrent9",
        "KickassTorrents",
        "TorrentProject",
        "Torrentz2",
      ],
      active: "1337x",
    },
  },
  subtitles: {
    limit: 30,
    details: {
      downloads: true,
    },
    languages: {
      available: [
        "Afrikaans",
        "Albanian",
        "Arabic",
        "Armenian",
        "Asturian",
        "Azerbaijani",
        "Basque",
        "Belarusian",
        "Bengali",
        "Bosnian",
        "Breton",
        "Bulgarian",
        "Burmese",
        "Catalan",
        "Chinese (simplified)",
        "Chinese (traditional)",
        "Chinese bilingual",
        "Croatian",
        "Czech",
        "Danish",
        "Dutch",
        "English",
        "Esperanto",
        "Estonian",
        "Extremaduran",
        "Finnish",
        "French",
        "Galician",
        "Georgian",
        "German",
        "Greek",
        "Hebrew",
        "Hindi",
        "Hungarian",
        "Icelandic",
        "Indonesian",
        "Italian",
        "Japanese",
        "Kannada",
        "Kazakh",
        "Khmer",
        "Korean",
        "Kurdish",
        "Latvian",
        "Lithuanian",
        "Luxembourgish",
        "Macedonian",
        "Malay",
        "Malayalam",
        "Manipuri",
        "Mongolian",
        "Montenegrin",
        "Norwegian",
        "Occitan",
        "Persian",
        "Polish",
        "Portuguese",
        "Portuguese (BR)",
        "Portuguese (MZ)",
        "Romanian",
        "Russian",
        "Serbian",
        "Sinhalese",
        "Slovak",
        "Slovenian",
        "Spanish",
        "Swahili",
        "Swedish",
        "Syriac",
        "Tagalog",
        "Tamil",
        "Telugu",
        "Thai",
        "Turkish",
        "Ukrainian",
        "Urdu",
        "Vietnamese",
      ],
      favorites: [
        "English",
        "French",
        "German",
        "Hindi",
        "Italian",
        "Japanese",
        "Portuguese",
        "Russian",
        "Spanish",
      ],
    },
    opensubtitles: {
      useragent: "PlayMe v1",
      username: null,
      password: null,
      ssl: true,
    },
  },
  webtorrent: {
    options: ["--keep-seeding"],
    trackers: [
      /* High-uptime UDP trackers */
      "udp://tracker.opentrackr.org:1337/announce",
      "udp://open.stealth.si:80/announce",
      "udp://tracker.torrent.eu.org:451/announce",
      "udp://exodus.desync.com:6969/announce",
      "udp://tracker.dler.org:6969/announce",
      "udp://explodie.org:6969/announce",
      "udp://tracker.openbittorrent.com:6969/announce",
      "udp://open.tracker.cl:1337/announce",
      "udp://tracker.tiny-vps.com:6969/announce",
      "udp://tracker.filemail.com:6969/announce",
      "udp://tracker.qu.ax:6969/announce",
      "udp://tracker-udp.gbitt.info:80/announce",
      "udp://open.demonii.com:1337/announce",
      "udp://p4p.arenabg.com:1337/announce",
      "udp://tracker.zer0day.to:1337/announce",
      /* HTTP/HTTPS trackers */
      "https://tracker.tamersunion.org/announce",
      "https://tracker.gbitt.info/announce",
      "http://tracker.bt4g.com:2095/announce",
      /* WebTorrent WebSockets (WSS) */
      "wss://tracker.openwebtorrent.com",
      "wss://tracker.btorrent.xyz",
      "wss://tracker.webtorrent.dev",
      "wss://tracker.files.fm:7073/announce",
    ],
    trackersListUrl: null, // e.g. "https://raw.githubusercontent.com/ngosang/trackerslist/master/trackers_best.txt", for fetching fresh trackers at runtime
  },
  modernDownload: {
    options: [], // Custom options to always pass to aria2c
  },
  prompt: {
    fullscreen: true,
    rows: 10,
  },
};

/* INIT */

function initPrompt() {
  prompt.FULLSCREEN = Config.prompt.fullscreen;
  prompt.PAGE_SIZE = Config.prompt.rows;
}

function initLocale() {
  const locale = osLocale.sync().replace("_", "-"),
    languageName = localeCode.getLanguageName(locale),
    language = Config.subtitles.languages.available.find((language) =>
      language.startsWith(languageName)
    );

  if (!language) return;

  Config.subtitles.languages.favorites = _.uniq([
    language,
    ...Config.subtitles.languages.favorites,
  ]);
}

function initLocalConfig() {
  try {
    const content = fs
      .readFileSync(Config.localConfigPath, { encoding: "utf8" })
      .toString();

    if (!content || !content.trim()) return;

    const localConfig = _.attempt(JSON5.parse, content);

    if (_.isError(localConfig)) {
      console.error(
        colors.red(
          `Error reading the configuration file (${colors.bold(
            Config.localConfigPath
          )}). Is it properly formatted JSON?`
        )
      );
    } else {
      _.mergeWith(Config, localConfig, (prev, next) => {
        if (!_.isArray(prev) || !_.isArray(next)) return;
        return next;
      });
    }
  } catch (e) {}
}

initLocale();
initLocalConfig();
initPrompt();

/* EXPORT */

export default Config;
