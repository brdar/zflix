import { castArray } from "lodash";
import caporal from "caporal";
import updater from "./tiny-updater";
import { name, version } from "../package.json";
import Utils from "./utils";
import { Zflix } from "./zflix";

export async function cli() {
  process.on("SIGINT", () => process.exit(1)); // Force quitting

  caporal
    .version(version)
    .argument("[title|torrent]", "Video title or torrent identifier")
    .argument("[-- webtorrent options...]", "WebTorrent options")
    .option(
      "--modern-download-only",
      "Download only, using aria2 instead of WebTorrent",
    )
    .action(async (args, options) => {
      await Utils.checkConnection();

      updater({ name, version });

      args = castArray(args.titleTorrent || []).concat(args.webtorrentOptions);

      const doubleDashIndex = args.findIndex((x) => x === "--"),
        hasWebtorrentOptions = doubleDashIndex >= 0,
        queryOrTorrent = hasWebtorrentOptions
          ? args.slice(0, doubleDashIndex).join(" ")
          : args.join(" "),
        webtorrentOptions = hasWebtorrentOptions
          ? args.slice(doubleDashIndex + 1)
          : [];

      const zflix = new Zflix();

      if (options.modernDownloadOnly) {
        if (!queryOrTorrent)
          return console.error(
            "Please provide a title or torrent identifier to download.",
          );

        return zflix.modernDownload(queryOrTorrent);
      }

      if (!queryOrTorrent) return zflix.wizard(webtorrentOptions);

      return zflix.lucky(queryOrTorrent, webtorrentOptions);
    });

  caporal.parse(process.argv);
}
