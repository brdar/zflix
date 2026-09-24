import { difference, isNumber, isString, indexOf } from "lodash";
import filesizeParser from "filesize-parser";
import { createWriteStream } from "fs";
import * as inquirer from "inquirer";
import * as path from "path";
import prompt from "inquirer-helpers";
import isOnline from "is-online";
import * as prettySize from "prettysize";
import request from "request-promise-native";
import * as temp from "temp";
import Config from "./config";
import { colors } from "./tiny-colors";

const Utils = {
  async checkConnection() {
    const online = await isOnline();

    if (!online)
      throw new Error(
        colors.red("Looks like you are offline, try again later.\n"),
      );
  },

  prompt: {
    parseList(list: string[], favorites: string[] = []) {
      list = difference(list, favorites);

      if (!list.length) return favorites;
      if (!favorites.length) return list;

      return [...favorites, new inquirer.Separator(), ...list]; //FIXME: Proper separator width
    },

    async title(message, titles) {
      /* CHECKS */

      const hasSeeders = titles[0] && isNumber(titles[0].seeds),
        hasLeechers = titles[0] && isNumber(titles[0].peers),
        hasSize = titles[0] && isString(titles[0].size),
        hasTime = titles[0] && isString(titles[0].time);

      /* TABLE */

      const table: string[][] = [];

      titles.forEach((title) => {
        const row: string[] = [];

        row.push(Utils.torrent.parseTitle(title.title));

        if (Config.torrents.details.seeders && hasSeeders)
          row.push(title.seeds);
        if (Config.torrents.details.leechers && hasLeechers)
          row.push(title.peers);
        if (Config.torrents.details.size && hasSize)
          row.push(Utils.torrent.parseSize(title.size));
        if (Config.torrents.details.time && hasTime) row.push(title.time);

        table.push(row);
      });

      /* COLORS */

      const colors: (undefined | string)[] = [undefined];

      if (Config.torrents.details.seeders && hasSeeders) colors.push("green");
      if (Config.torrents.details.leechers && hasLeechers) colors.push("red");
      if (Config.torrents.details.size && hasSize) colors.push("yellow");
      if (Config.torrents.details.time && hasTime) colors.push("magenta");

      return await prompt.table(message, table, titles, colors);
    },

    async subtitles(message, subtitlesAll) {
      /* TABLE */

      const table: string[][] = [];

      subtitlesAll.forEach((subtitles) => {
        const row: string[] = [];

        row.push(Utils.subtitles.parseTitle(subtitles.filename));

        if (Config.subtitles.details.downloads) row.push(subtitles.downloads);

        table.push(row);
      });

      /* COLORS */

      const colors = [undefined, "green"];

      return await prompt.table(message, table, subtitlesAll, colors);
    },
  },

  torrent: {
    parseTitle(title) {
      return title
        .replace(/\d+(\.\d+)? ?[k|m|g|t]b/gi, "") // Size info
        .replace(/\s\s+/g, " ") // Multiple spaces
        .replace(/- -/g, "-") // Empty blocks between dashes
        .replace(/\s*-$/, ""); // Ending dash
    },

    parseSize(size) {
      try {
        const bytes = filesizeParser(size);

        return prettySize(bytes, true, true, 1);
      } catch (e) {
        return size;
      }
    },
  },

  subtitles: {
    parseTitle(title) {
      return title.replace(/\.srt$/i, ""); // Extension
    },

    async download({ url, filename }) {
      const content = await request(url),
        stream = Config.downloads.save
          ? createWriteStream(path.join(Config.downloads.path, filename))
          : temp.createWriteStream();

      stream.write(content);
      stream.end();

      return stream;
    },
  },

  webtorrent: {
    options: {
      appRe: new RegExp(`^--(${Config.outputs.supported.join("|")})$`, "i"),
      downloadRe: /^--download$/i,
      outRe: /^--(o|out)$/i,
      subtitlesRe: /^--subtitles$/i,
      keepSeeding: "--keep-seeding",

      isOptionSet(options: string[], regex) {
        return !!options.find((option) => !!option.match(regex));
      },

      isAppSet(options: string[]) {
        return (
          Utils.webtorrent.options.isOptionSet(
            options,
            Utils.webtorrent.options.appRe,
          ) || Utils.webtorrent.options.isDownloadSet(options)
        );
      },

      isDownloadSet(options: string[]) {
        return Utils.webtorrent.options.isOptionSet(
          options,
          Utils.webtorrent.options.downloadRe,
        );
      },

      isSubtitlesSet(options: string[]) {
        return Utils.webtorrent.options.isOptionSet(
          options,
          Utils.webtorrent.options.subtitlesRe,
        );
      },

      isOutSet(options: string[]) {
        return Utils.webtorrent.options.isOptionSet(
          options,
          Utils.webtorrent.options.outRe,
        );
      },

      setApp(options: string[], app: string) {
        options.push(`--${app.toLowerCase()}`);

        return options;
      },

      setSubtitles(options: string[], subtitles: string) {
        options.push("--subtitles", subtitles);

        return options;
      },

      setOut(options: string[], output: string) {
        options.push("--out", output);

        return options;
      },

      getAnnounces(options: string[]) {
        const urls: string[] = [];

        options.forEach((option, index) => {
          if (
            /^(?:--announce|-a)$/i.test(option) &&
            options[index + 1] !== undefined
          )
            urls.push(options[index + 1].toLowerCase());
        });

        return urls;
      },

      setAnnounces(options: string[], urls: string[]) {
        const existing = Utils.webtorrent.options.getAnnounces(options);

        urls.forEach((url) => {
          const normalized = url.toLowerCase();

          if (existing.includes(normalized)) return;

          existing.push(normalized);
          options.push("--announce", url);
        });

        return options;
      },

      parseTrackersList(content: string) {
        return String(content)
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => /^[a-z][a-z0-9+.-]*:\/\//i.test(line));
      },

      async fetchTrackers(url: string, timeout = 3000): Promise<string[]> {
        try {
          const content = await request({ url, timeout });

          return Utils.webtorrent.options.parseTrackersList(content);
        } catch (e) {
          return [];
        }
      },

      parse(dynamics: string[], defaults: string[] = []) {
        const { appRe, downloadRe, keepSeeding } = Utils.webtorrent.options;

        /* ENSURING NO DUPLICATE --APP SWITCH */

        if (
          Utils.webtorrent.options.isAppSet(dynamics) &&
          Utils.webtorrent.options.isAppSet(defaults)
        ) {
          defaults = defaults.filter(
            (option) => !option.match(appRe) && !option.match(downloadRe),
          );
        }

        /* OPTIONS */

        let options = defaults.concat(dynamics);

        /* ENSURING --APP SWITCH */

        if (
          (Config.outputs.available.length ||
            Config.outputs.favorites.length) &&
          !Utils.webtorrent.options.isAppSet(dynamics)
        ) {
          options = Utils.webtorrent.options.setApp(
            dynamics,
            Config.outputs.favorites[0] || Config.outputs.available[0],
          );
        }

        /* HANDLING DOWNLOAD-ONLY MODE */

        const isDownload = Utils.webtorrent.options.isDownloadSet(options);

        if (isDownload) {
          /* DOWNLOAD WINS OVER PLAYERS, AND ITS SENTINEL IS INTERNAL-ONLY */

          options = options.filter(
            (option) => !option.match(appRe) && !option.match(downloadRe),
          );

          /* DOWNLOADS SHOULD QUIT WHEN DONE, UNLESS EXPLICITLY ASKED TO SEED */

          if (!dynamics.includes(keepSeeding)) {
            options = options.filter((option) => option !== keepSeeding);
          }
        }

        /* ENSURING --OUT SETTING */

        if (!Utils.webtorrent.options.isOutSet(options)) {
          const outPath =
            Config.downloads.save || isDownload
              ? Config.downloads.path
              : temp.mkdirSync("zflix-");

          if (isDownload && !Config.downloads.save) {
            console.error(
              colors.yellow(
                `Download-only mode: saving to "${colors.bold(
                  Config.downloads.path,
                )}" (ignoring ${colors.bold("downloads.save")} being disabled)`,
              ),
            );
          }

          options = Utils.webtorrent.options.setOut(options, outPath);
        }

        /* RETURN */

        return options;
      },
    },
  },

  language: {
    codes: [
      "afr",
      "alb",
      "ara",
      "arm",
      "ast",
      "aze",
      "baq",
      "bel",
      "ben",
      "bos",
      "bre",
      "bul",
      "bur",
      "cat",
      "chi",
      "zht",
      "zhe",
      "hrv",
      "cze",
      "dan",
      "dut",
      "eng",
      "epo",
      "est",
      "ext",
      "fin",
      "fre",
      "glg",
      "geo",
      "ger",
      "ell",
      "heb",
      "hin",
      "hun",
      "ice",
      "ind",
      "ita",
      "jpn",
      "kan",
      "kaz",
      "khm",
      "kor",
      "kur",
      "lav",
      "lit",
      "ltz",
      "mac",
      "may",
      "mal",
      "mni",
      "mon",
      "mne",
      "nor",
      "oci",
      "per",
      "pol",
      "por",
      "pob",
      "pom",
      "rum",
      "rus",
      "scc",
      "sin",
      "slo",
      "slv",
      "spa",
      "swa",
      "swe",
      "syr",
      "tgl",
      "tam",
      "tel",
      "tha",
      "tur",
      "ukr",
      "urd",
      "vie",
    ],
    names: [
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

    getCode(name) {
      const { codes, names } = Utils.language;

      return codes[indexOf(names, name)];
    },

    getName(code) {
      const { codes, names } = Utils.language;

      return names[indexOf(codes, code)];
    },
  },
};

export default Utils;
