class JM extends ComicSource {
  // Note: The fields which are marked as [Optional] should be removed if not used

  // name of the source
  name = "禁漫天堂";

  // unique id of the source
  key = "jm";

  version = "1.5.1";

  minAppVersion = "1.5.0";

  static jmVersion = "2.1.17";

  static jmPkgName = "com.example.app";

  // update url
  url = "https://cdn.jsdelivr.net/gh/haukuen/venera-configs@main/jm.js";

  dailyCheckInInProgress = false;

  commentReplyCache = new Map();

  folderCache = null;

  favoriteFolderCache = new Map();

  comicFavoriteCache = new Map();

  hotTags = null;

  static fallbackServers = [
    "www.cdnbtd.net",
    "www.cdnutc.cc",
    "www.cdngwc.net",
    "www.cdngwc.club",
  ];

  static apiDomains = [
    "www.cdnbtd.net",
    "www.cdnutc.cc",
    "www.cdngwc.net",
    "www.cdngwc.club",
  ];

  static imageUrl = "https://cdn-msp2.jmdanjonproxy.vip";

  static ua =
    "Mozilla/5.0 (Linux; Android 10; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36";

  get ua() {
    return JM.ua;
  }

  get baseUrl() {
    let index = parseInt(this.loadSetting("apiDomain")) - 1;
    return `https://${JM.apiDomains[index]}`;
  }

  get imageUrl() {
    return JM.imageUrl;
  }

  overwriteApiDomains(domains) {
    if (domains.length != 0) JM.apiDomains = domains;
  }

  overwriteImgUrl(url) {
    if (url.length != 0) JM.imageUrl = url;
  }

  isNum(str) {
    return /^\d+$/.test(str);
  }

  normalizeId(input) {
    if (input === null || input === undefined) return input;
    let id = String(input).trim();
    if (/^jm/i.test(id)) {
      id = id.substring(2);
    }
    if (/^\d+$/.test(id)) {
      return id;
    }
    let match =
      id.match(/\/album\/(\d+)/i) ||
      id.match(/\/photo\/(\d+)/i) ||
      id.match(/[?&](?:aid|id)=(\d+)/i) ||
      id.match(/jm(\d+)/i);
    if (match) {
      return match[1];
    }
    return id;
  }

  toText(value) {
    if (value === null || value === undefined) return "";
    if (Array.isArray(value)) {
      return value
        .map((e) =>
          typeof e === "object" && e !== null
            ? this.toText(e.name ?? e.tag ?? e.title ?? e.id ?? "")
            : this.toText(e),
        )
        .filter((e) => e.length > 0)
        .join(", ");
    }
    if (typeof value === "object") {
      return this.toText(value.name ?? value.tag ?? value.title ?? "");
    }
    return String(value);
  }

  toList(value) {
    if (value === null || value === undefined) return [];
    if (Array.isArray(value)) {
      return value.map((e) => this.toText(e)).filter((e) => e.length > 0);
    }
    let text = this.toText(value).trim();
    return text ? [text] : [];
  }

  stripHtml(raw) {
    let s = this.toText(raw ?? "");
    if (!s.includes("<")) {
      return s.trim();
    }
    s = s.replace(/<\s*br\s*\/?\s*>/gi, "\n");
    s = s.replace(/<\/\s*(p|div|li|tr)\s*>/gi, "\n");
    s = s.replace(/<[^>]*>/g, "");
    s = s
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'");
    return s
      .split("\n")
      .map((line) => line.trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  parseCount(value) {
    if (value === null || value === undefined || value === "") return 0;
    if (typeof value === "number") return isNaN(value) ? 0 : value;
    let s = String(value)
      .trim()
      .replace(/,/g, "");
    if (!s) return 0;
    let match = s.match(/^([\d.]+)\s*([kKmM萬万]?)/);
    if (!match) return 0;
    let n = parseFloat(match[1]);
    if (isNaN(n)) return 0;
    let unit = match[2].toLowerCase();
    if (unit === "k") n *= 1000;
    else if (unit === "m") n *= 1000000;
    else if (unit === "萬" || unit === "万") n *= 10000;
    return Math.round(n);
  }

  formatDate(value) {
    if (value === null || value === undefined || value === "") return "";
    let n = Number(value);
    if (!n || isNaN(n)) {
      let d = new Date(value);
      if (isNaN(d.getTime())) return "";
      return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    }
    let d = new Date(n < 1e12 ? n * 1000 : n);
    if (isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  extractAlbumList(data) {
    if (Array.isArray(data)) {
      return { list: data, total: data.length };
    }
    if (!data || typeof data !== "object") {
      return { list: [], total: 0 };
    }
    let list = [];
    for (let key of ["list", "content", "item", "items", "albums", "data"]) {
      if (Array.isArray(data[key])) {
        list = data[key];
        break;
      }
    }
    let totalRaw = data.total ?? data.totalCnt ?? data.total_count ?? data.count;
    let total = Number(totalRaw);
    if (isNaN(total) || total < 0) {
      total = list.length;
    }
    return { list: list, total: total };
  }

  parseComicList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((e) => {
        if (!e) return false;
        let id = e.id ?? e.aid;
        return id !== null && id !== undefined;
      })
      .map((e) => this.parseComic(e));
  }

  cacheCommentReplies(list) {
    if (!Array.isArray(list)) return;
    for (let e of list) {
      if (!e) continue;
      let cid = e.CID ?? e.cid;
      if (cid === null || cid === undefined) continue;
      this.commentReplyCache.set(
        String(cid),
        Array.isArray(e.replys) ? e.replys : [],
      );
    }
  }

  parseComment(e) {
    let photo = e.photo ? String(e.photo) : "";
    let avatar;
    if (photo && !photo.startsWith("nopic-")) {
      avatar = /^https?:\/\//i.test(photo) ? photo : this.getAvatarUrl(photo);
    }
    let replies = Array.isArray(e.replys) ? e.replys : [];
    let cid = e.CID ?? e.cid;
    let score;
    if (e.likes !== undefined && e.likes !== null && e.likes !== "") {
      score = this.parseCount(e.likes);
    }
    let isLiked;
    if (e.liked !== undefined && e.liked !== null) {
      isLiked =
        e.liked === true ||
        e.liked === 1 ||
        e.liked === "1" ||
        e.liked === "true";
    }
    return new Comment({
      id: cid !== null && cid !== undefined ? String(cid) : undefined,
      userName: this.toText(e.nickname || e.username || ""),
      avatar: avatar,
      content: this.stripHtml(e.content),
      time:
        e.addtime !== undefined && e.addtime !== null
          ? String(e.addtime)
          : undefined,
      replyCount: replies.length,
      score: score,
      isLiked: isLiked,
    });
  }

  buildSearchTimeOptions() {
    let now = new Date();
    let year = now.getFullYear();
    let options = ["all-全部", "month-本月", "lastMonth-上月"];
    for (let i = 0; i < 5; i++) {
      let y = year - i;
      options.push(`${y}-${y}年`);
    }
    return options;
  }

  getSubCategoryOptions(param) {
    const map = {
      doujin: [
        "all-全部",
        "CG-CG",
        "chinese-漢化",
        "japanese-日語",
        "no_mosaic-無碼",
        "coloring-上色",
      ],
      short: [
        "all-全部",
        "chinese-漢化",
        "japanese-日語",
        "no_mosaic-無碼",
        "coloring-上色",
      ],
      single: [
        "all-全部",
        "chinese-漢化",
        "japanese-日語",
        "youth-青年漫",
        "no_mosaic-無碼",
        "coloring-上色",
      ],
      hanman: ["all-全部", "chinese-漢化"],
      meiman: [
        "all-全部",
        "18scan-18SCAN",
        "manhwa-韓漫",
        "comic-美漫",
        "other-其他",
        "irodori-IRODORI",
        "fakku-FAKKU",
      ],
      another: ["all-全部", "other-其他", "3d-3D", "cosplay-Cosplay"],
    };
    return map[param] ?? null;
  }

  async loadHotTags() {
    try {
      let res = await this.get(`${this.baseUrl}/hot_tags`);
      let data = JSON.parse(res);
      let list = Array.isArray(data)
        ? data
        : (data.list ?? data.tags ?? data.content ?? []);
      let tags = (Array.isArray(list) ? list : [])
        .map((e) =>
          typeof e === "string" ? e : (e?.tag ?? e?.name ?? e?.title ?? ""),
        )
        .map((e) => String(e).trim())
        .filter((e) => e.length > 0);
      if (tags.length > 0) {
        this.hotTags = tags;
        this.saveData("hot_tags", tags);
      }
    } catch (e) {
      // ignore hot tags failure
    }
  }

  getHotTags() {
    if (!Array.isArray(this.hotTags)) {
      let cached = this.loadData("hot_tags");
      this.hotTags = Array.isArray(cached) ? cached : [];
    }
    return this.hotTags;
  }

  get baseHeaders() {
    return {
      Accept: "*/*",
      "Accept-Encoding": "gzip, deflate, br, zstd",
      "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
      Connection: "keep-alive",
      Origin: "https://localhost",
      Referer: "https://localhost/",
      "Sec-Fetch-Dest": "empty",
      "Sec-Fetch-Mode": "cors",
      "Sec-Fetch-Site": "cross-site",
      "X-Requested-With": JM.jmPkgName,
    };
  }

  getApiHeaders(time) {
    if (this.loadSetting("dailyCheckInTask")) {
      this.dailyCheckIn(true);
    }
    const jmAuthKey = "18comicAPPContent";
    let token = Convert.md5(Convert.encodeUtf8(`${time}${jmAuthKey}`));

    return {
      ...this.baseHeaders,
      Authorization: "Bearer",
      "Sec-Fetch-Storage-Access": "active",
      token: Convert.hexEncode(token),
      tokenparam: `${time},${JM.jmVersion}`,
      "User-Agent": this.ua,
    };
  }

  getImgHeaders() {
    return {
      Accept:
        "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      "Accept-Encoding": "gzip, deflate, br, zstd",
      "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
      Connection: "keep-alive",
      Referer: "https://localhost/",
      "Sec-Fetch-Dest": "image",
      "Sec-Fetch-Mode": "no-cors",
      "Sec-Fetch-Site": "cross-site",
      "Sec-Fetch-Storage-Access": "active",
      "User-Agent": this.ua,
      "X-Requested-With": JM.jmPkgName,
    };
  }

  getCoverUrl(id) {
    return `${this.imageUrl}/media/albums/${id}_3x4.jpg`;
  }

  getImageUrl(id, imageName) {
    return `${this.imageUrl}/media/photos/${id}/${imageName}`;
  }

  getAvatarUrl(imageName) {
    return `${this.imageUrl}/media/users/${imageName}`;
  }

  async init() {
    if (this.loadSetting("refreshDomainsOnStart")) {
      try {
        await this.refreshApiDomains(false);
      } catch (e) {}
    }
    try {
      await this.refreshImgUrl(false);
    } catch (e) {}
    this.loadHotTags();
  }

  /**
   *
   * @param showConfirmDialog {boolean}
   */
  async refreshApiDomains(showConfirmDialog) {
    let urls = [
      "https://rup4a04-c01.tos-ap-southeast-1.bytepluses.com/newsvr-2025.txt",
      "https://rup4a04-c02.tos-cn-hongkong.bytepluses.com/newsvr-2025.txt",
      "https://rup4a04-c03.tos-cn-beijing.bytepluses.com.cn/newsvr-2025.txt",
    ];
    let domainSecret = "diosfjckwpqpdfjkvnqQjsik";
    let title = "";
    let message = "";
    let servers = [];
    let domains = [];
    for (let url of urls) {
      try {
        let res = await fetch(url, { headers: this.baseHeaders });
        if (res && res.status === 200) {
          let data = this.convertData(await res.text(), domainSecret);
          let json = JSON.parse(data);
          if (Array.isArray(json["Server"]) && json["Server"].length > 0) {
            title = "Update Success";
            message = "\n";
            servers = json["Server"].slice(0, 4);
            break;
          }
        }
      } catch (e) {}
    }
    if (servers.length === 0) {
      title = "Update Failed";
      message = `Using built-in domains:\n\n`;
      servers = JM.fallbackServers;
    }
    for (let i = 0; i < servers.length; i++) {
      message = message + `線路${i + 1}:  ${servers[i]}\n\n`;
      domains.push(servers[i]);
    }
    if (showConfirmDialog) {
      UI.showDialog(title, message, [
        {
          text: "Cancel",
          callback: () => {},
        },
        {
          text: "Apply",
          callback: () => {
            this.overwriteApiDomains(domains);
            this.refreshImgUrl(true);
          },
        },
      ]);
    } else {
      this.overwriteApiDomains(domains);
    }
  }

  /**
   *
   * @param showMessage {boolean}
   */
  async refreshImgUrl(showMessage) {
    let index = this.loadSetting("imageStream");
    let res = await this.get(
      `${this.baseUrl}/setting?app_img_shunt=${index}&express=`,
    );
    let setting = JSON.parse(res);
    if (setting["img_host"]) {
      if (showMessage) {
        UI.showMessage(`Image Stream ${index}:\n${setting["img_host"]}`);
      }
      this.overwriteImgUrl(setting["img_host"]);
    }
  }

  /**
   *
   * @param comic {object}
   * @returns {Comic}
   */
  parseComic(comic) {
    let rawId = comic.id ?? comic.aid ?? comic._id ?? "";
    let id = this.normalizeId(rawId);
    let author = this.toText(comic.author);
    let title = this.toText(comic.name);
    let description = this.toText(comic.description ?? "");
    let cover = this.getCoverUrl(id);
    let tags = [];
    let category = comic.category;
    let categoryTitle =
      typeof category === "string" ? category : category?.title;
    if (categoryTitle) {
      tags.push(this.toText(categoryTitle));
    }
    let categorySub = comic.category_sub;
    let categorySubTitle =
      typeof categorySub === "string" ? categorySub : categorySub?.title;
    if (categorySubTitle) {
      tags.push(this.toText(categorySubTitle));
    }
    return new Comic({
      id: id,
      title: title,
      subTitle: author,
      cover: cover,
      tags: tags,
      description: description,
    });
  }

  /**
   *
   * @param input {string}
   * @param secret {string}
   * @returns {string}
   */
  convertData(input, secret) {
    let key = Convert.encodeUtf8(
      Convert.hexEncode(Convert.md5(Convert.encodeUtf8(secret))),
    );
    let data = Convert.decodeBase64(input);
    let decrypted = Convert.decryptAesEcb(data, key);
    let res = Convert.decodeUtf8(decrypted);
    let start = 0;
    while (start < res.length && res[start] !== "{" && res[start] !== "[") {
      start++;
    }
    let end = res.length - 1;
    while (end > start && res[end] !== "}" && res[end] !== "]") {
      end--;
    }
    return res.substring(start, end + 1);
  }

  /**
   *
   * @param url {string}
   * @returns {Promise<string>}
   */
  async get(url) {
    let time = Math.floor(Date.now() / 1000);
    let kJmSecret = "185Hcomic3PAPP7R";
    let res = await Network.get(url, this.getApiHeaders(time));
    if (res.status !== 200) {
      if (res.status === 401) {
        let json = JSON.parse(res.body);
        let message = json.errorMsg;
        if (message === "請先登入會員" && this.isLogged) {
          throw "Login expired";
        }
        throw message ?? "Invalid Status Code: " + res.status;
      }
      throw "Invalid Status Code: " + res.status;
    }
    let json = JSON.parse(res.body);
    let data = json.data;
    if (typeof data !== "string") {
      throw "Invalid Data";
    }
    return this.convertData(data, `${time}${kJmSecret}`);
  }

  async post(url, body) {
    let time = Math.floor(Date.now() / 1000);
    let kJmSecret = "185Hcomic3PAPP7R";
    let res = await Network.post(
      url,
      {
        ...this.getApiHeaders(time),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    );
    if (res.status !== 200) {
      if (res.status === 401) {
        let json = JSON.parse(res.body);
        let message = json.errorMsg;
        if (message === "請先登入會員" && this.isLogged) {
          throw "Login expired";
        }
        throw message ?? "Invalid Status Code: " + res.status;
      }
      throw "Invalid Status Code: " + res.status;
    }
    let json = JSON.parse(res.body);
    let data = json.data;
    if (typeof data !== "string") {
      throw "Invalid Data";
    }
    return this.convertData(data, `${time}${kJmSecret}`);
  }

  async dailyCheckIn(isTask = false) {
    if (this.dailyCheckInInProgress) return;
    this.dailyCheckInInProgress = true;
    try {
      const lastCheckInDate = this.loadData("lastCheckInDate");
      const today = new Date().toLocaleDateString("zh-CN");
      if (lastCheckInDate && lastCheckInDate === today) {
        if (isTask) return;
        throw "Already checked in today";
      }
      if (!this.isLogged) {
        if (isTask) return;
        throw "Please login to check-in";
      }
      const uid = this.loadData("uid");
      if (!uid) {
        throw "Invalid uid, please login again";
      }
      const checkRecordRes = await this.get(
        `${this.baseUrl}/daily?user_id=${uid}`,
      );
      const checkRecord = JSON.parse(checkRecordRes);
      if (!("daily_id" in checkRecord)) {
        throw "Invalid daily_id, check-in failed";
      }
      const daily_id = checkRecord.daily_id;
      const checkResultRes = await this.post(
        `${this.baseUrl}/daily_chk`,
        `user_id=${uid}&daily_id=${daily_id}`,
      );
      const checkResult = JSON.parse(checkResultRes);
      if (!checkResult.msg) {
        throw "Invalid check-in result, check-in failed";
      }
      UI.showMessage(checkResult.msg);
      this.saveData("lastCheckInDate", today);
    } catch (e) {
      if (isTask) return;
      UI.showMessage(String(e));
      throw e;
    } finally {
      this.dailyCheckInInProgress = false;
    }
  }

  // [Optional] account related
  account = {
    /**
     * [Optional] login with account and password, return any value to indicate success
     * @param account {string}
     * @param pwd {string}
     * @returns {Promise<any>}
     */
    login: async (account, pwd) => {
      let time = Math.floor(Date.now() / 1000);
      let res = await this.post(
        `${this.baseUrl}/login`,
        `username=${encodeURIComponent(account)}&password=${encodeURIComponent(pwd)}`,
      );
      let json = JSON.parse(res);
      if (json.status === "fail") {
        throw json.msg ?? "Failed to login";
      }
      if (!json.uid) {
        throw json.msg ?? "Failed to login: invalid response";
      }
      this.saveData("uid", String(json.uid));
      this.folderCache = null;
      this.favoriteFolderCache.clear();
      this.commentReplyCache.clear();
      return "ok";
    },

    /**
     * logout function, clear account related data
     */
    logout: () => {
      for (let url of JM.apiDomains) {
        Network.deleteCookies(url);
      }
      this.deleteData("uid");
      this.deleteData("lastCheckInDate");
      this.folderCache = null;
      this.favoriteFolderCache.clear();
      this.commentReplyCache.clear();
      this.comicFavoriteCache.clear();
    },

    // {string?} - register url
    registerWebsite: null,
  };

  // explore page list
  explore = [
    {
      // title of the page.
      // title is used to identify the page, it should be unique
      title: "禁漫天堂",

      /// multiPartPage or multiPageComicList or mixed
      type: "multiPartPage",

      /**
       * load function
       * @param page {number | null} - page number, null for `singlePageWithMultiPart` type
       * @returns {{}}
       * - for `multiPartPage` type, return [{title: string, comics: Comic[], viewMore: string?}]
       * - for `multiPageComicList` type, for each page(1-based), return {comics: Comic[], maxPage: number}
       * - for `mixed` type, use param `page` as index. for each index(0-based), return {data: [], maxPage: number?}, data is an array contains Comic[] or {title: string, comics: Comic[], viewMore: string?}
       */
      load: async (page) => {
        let res = await this.get(`${this.baseUrl}/promote?page=0`);
        let result = [];

        for (let e of JSON.parse(res)) {
          let title = e["title"];
          let type = e.type;
          let id = e.id.toString();
          if (type === "category_id") {
            id = e.slug;
          }
          if (["library", "novels"].includes(type)) {
            continue;
          }
          let comics = e.content.map((e) => this.parseComic(e));
          result.push({
            title: e.title,
            comics: comics,
            viewMore: `category:${title}@${id}`,
          });
        }

        return result;
      },
    },
    {
      title: "禁漫天堂 隨機推薦",
      type: "multiPageComicList",
      load: async (page) => {
        let res = await this.get(`${this.baseUrl}/random_recommend`);
        let data = JSON.parse(res);
        let extracted = this.extractAlbumList(data);
        return {
          comics: this.parseComicList(extracted.list),
          maxPage: 1,
        };
      },
    },
    {
      title: "禁漫天堂 觀看歷史",
      type: "multiPageComicList",
      load: async (page) => {
        if (!this.isLogged) {
          throw this.translate("Please login first");
        }
        let res = await this.get(`${this.baseUrl}/watch_list?page=${page}`);
        let data = JSON.parse(res);
        let extracted = this.extractAlbumList(data);
        return {
          comics: this.parseComicList(extracted.list),
          maxPage: Math.max(1, Math.ceil(extracted.total / 20)),
        };
      },
    },
    {
      title: "禁漫天堂 追更",
      type: "multiPageComicList",
      load: async (page) => {
        if (!this.isLogged) {
          throw this.translate("Please login first");
        }
        let res = await this.post(
          `${this.baseUrl}/album_tracking`,
          `page=${page}`,
        );
        let data = JSON.parse(res);
        let extracted = this.extractAlbumList(data);
        return {
          comics: this.parseComicList(extracted.list),
          maxPage: Math.max(1, Math.ceil(extracted.total / 20)),
        };
      },
    },
  ];

  // categories
  category = {
    /// title of the category page, used to identify the page, it should be unique
    title: "禁漫天堂",
    parts: [
      {
        name: "每週必看",
        type: "fixed",
        categories: ["每週必看"],
        itemType: "category",
      },
      {
        name: "連載更新",
        type: "fixed",
        categories: ["每週連載"],
        categoryParams: ["serialization"],
        itemType: "category",
      },
      {
        name: "成人A漫",
        type: "fixed",
        categories: [
          "最新A漫",
          "同人",
          "單本",
          "短篇",
          "其他類",
          "韓漫",
          "美漫",
          "Cosplay",
          "3D",
          "禁漫漢化組",
        ],
        itemType: "category",
        categoryParams: [
          "0",
          "doujin",
          "single",
          "short",
          "another",
          "hanman",
          "meiman",
          "another_cosplay",
          "3D",
          "禁漫漢化組",
        ],
      },
      {
        name: "主題A漫",
        type: "fixed",
        categories: [
          "無修正",
          "劇情向",
          "青年漫",
          "校服",
          "純愛",
          "人妻",
          "教師",
          "百合",
          "Yaoi",
          "性轉",
          "NTR",
          "女裝",
          "癡女",
          "全彩",
          "女性向",
          "完結",
          "禁漫漢化組",
        ],
        itemType: "search",
      },
      {
        name: "角色扮演",
        type: "fixed",
        categories: [
          "御姐",
          "熟女",
          "巨乳",
          "貧乳",
          "女性支配",
          "教師",
          "女僕",
          "護士",
          "泳裝",
          "眼鏡",
          "連褲襪",
          "其他制服",
          "兔女郎",
        ],
        itemType: "search",
      },
      {
        name: "特殊PLAY",
        type: "fixed",
        categories: [
          "群交",
          "足交",
          "束縛",
          "肛交",
          "阿黑顏",
          "藥物",
          "扶他",
          "調教",
          "野外露出",
          "催眠",
          "自慰",
          "觸手",
          "獸交",
          "亞人",
          "怪物女孩",
          "皮物",
          "ryona",
          "騎大車",
        ],
        itemType: "search",
      },
      {
        name: "其他標籤",
        type: "fixed",
        categories: ["CG", "重口", "獵奇", "非H", "血腥暴力", "站長推薦"],
        itemType: "search",
      },
      {
        name: "熱門標籤",
        type: "dynamic",
        loader: () =>
          this.getHotTags().map((tag) => ({
            label: tag,
            target: {
              page: "search",
              attributes: {
                keyword: tag,
              },
            },
          })),
      },
    ],
    // enable ranking page
    enableRankingPage: true,
  };

  /// category comic loading related
  categoryComics = {
    /**
     * load comics of a category
     * @param category {string} - category name
     * @param param {string?} - category param
     * @param options {string[]} - options from optionList
     * @param page {number} - page number
     * @returns {Promise<{comics: Comic[], maxPage: number}>}
     */
    load: async (category, param, options, page) => {
      if (param === "serialization") {
        let type = options[0] ?? "all";
        let res = await this.get(
          `${this.baseUrl}/serialization?type=${encodeURIComponent(type)}&date=0&page=${page}`,
        );
        let data = JSON.parse(res);
        let extracted = this.extractAlbumList(data);
        return {
          comics: this.parseComicList(extracted.list),
          maxPage: Math.max(1, Math.ceil(extracted.total / 40)),
        };
      }
      if (category !== "每週必看") {
        let slug = param ?? category;
        let sub = options[1] && options[1] !== "all" ? options[1] : null;
        let c = sub ? `${slug}_${sub}` : slug;
        let res = await this.get(
          `${this.baseUrl}/categories/filter?o=${options[0]}&c=${encodeURIComponent(c)}&page=${page}`,
        );
        let data = JSON.parse(res);
        let total = Number(data.total) || 0;
        let maxPage = Math.max(1, Math.ceil(total / 80));
        let comics = this.parseComicList(data.content ?? []);
        return {
          comics: comics,
          maxPage: maxPage,
        };
      } else {
        let res = await this.get(
          `${this.baseUrl}/week/filter?id=${options[0]}&type=${options[1]}&page=0`,
        );
        let data = JSON.parse(res);
        let comics = this.parseComicList(data.list ?? []);
        return {
          comics: comics,
          maxPage: 1,
        };
      }
    },
    /**
     * [Optional] load options dynamically. If `optionList` is provided, this will be ignored.
     * @param category {string}
     * @param param {string?}
     * @return {Promise<{options: string[], label?: string}[]>} - return a list of option group, each group contains a list of options
     */
    optionLoader: async (category, param) => {
      if (param === "serialization") {
        return [
          {
            label: "類型",
            options: ["all-全部", "manga-日漫", "hanman-韓漫"],
          },
        ];
      }
      if (category !== "每週必看") {
        let groups = [
          {
            label: "排序",
            // For a single option, use `-` to separate the value and text, left for value, right for text
            options: [
              "mr-最新",
              "mv-總排行",
              "mv_m-月排行",
              "mv_w-周排行",
              "mv_t-日排行",
              "mp-最多圖片",
              "tf-最多喜歡",
            ],
          },
        ];
        let slug = param ?? category;
        let subs = this.getSubCategoryOptions(slug);
        if (subs) {
          groups.push({
            label: "子分類",
            options: subs,
          });
        }
        return groups;
      } else {
        let res = await this.get(`${this.baseUrl}/week`);
        let data = JSON.parse(res);
        let options = [];
        for (let e of data["categories"]) {
          options.push(`${e["id"]}-${e["time"]}`);
        }
        return [
          {
            label: "時間",
            options: options,
          },
          {
            label: "類型",
            options: ["manga-日漫", "hanman-韓漫", "another-其他"],
          },
        ];
      }
    },
    ranking: {
      // For a single option, use `-` to separate the value and text, left for value, right for text
      options: ["mv-總排行", "mv_m-月排行", "mv_w-周排行", "mv_t-日排行"],
      /**
       * load ranking comics
       * @param option {string} - option from optionList
       * @param page {number} - page number
       * @returns {Promise<{comics: Comic[], maxPage: number}>}
       */
      load: async (option, page) => {
        return this.categoryComics.load("總排行", "0", [option], page);
      },
    },
  };

  /// search related
  search = {
    /**
     * load search result
     * @param keyword {string}
     * @param options {(string | null)[]} - options from optionList
     * @param page {number}
     * @returns {Promise<{comics: Comic[], maxPage: number}>}
     */
    load: async (keyword, options, page) => {
      keyword = keyword.trim();
      keyword = encodeURIComponent(keyword);
      keyword = keyword.replace(/%20/g, "+");
      let timeOption = options[1] ?? "all";
      let url = `${this.baseUrl}/search?search_query=${keyword}&o=${options[0]}`;
      let now = new Date();
      let year = null;
      let month = null;
      if (timeOption === "month") {
        year = now.getFullYear();
        month = now.getMonth() + 1;
      } else if (timeOption === "lastMonth") {
        let prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        year = prev.getFullYear();
        month = prev.getMonth() + 1;
      } else if (/^\d{4}$/.test(String(timeOption))) {
        year = Number(timeOption);
      }
      if (year) {
        url += `&y=${year}`;
      }
      if (month) {
        url += `&m=${month}`;
      }
      if (page > 1) {
        url += `&page=${page}`;
      }
      let res = await this.get(url);
      let data = JSON.parse(res);
      let total = this.parseCount(data.total);
      let maxPage = Math.max(1, Math.ceil(total / 80));
      let comics = this.parseComicList(data.content ?? []);
      return {
        comics: comics,
        maxPage: maxPage,
      };
    },

    // provide options for search
    optionList: [
      {
        type: "select",
        // For a single option, use `-` to separate the value and text, left for value, right for text
        options: [
          "mr-最新",
          "mv-總排行",
          "mv_m-月排行",
          "mv_w-周排行",
          "mv_t-日排行",
          "mp-最多圖片",
          "tf-最多喜歡",
        ],
        // option label
        label: "排序",
      },
      {
        type: "select",
        options: this.buildSearchTimeOptions(),
        label: "時間",
      },
    ],
  };

  async toggleFavorite(comicId) {
    let res = await this.post(
      `${this.baseUrl}/favorite`,
      `aid=${encodeURIComponent(comicId)}`,
    );
    let json = null;
    try {
      json = JSON.parse(res);
    } catch (e) {}
    if (json && json.status === "fail") {
      throw json.msg ?? "Favorite action failed";
    }
    return json || {};
  }

  async moveFavorite(comicId, folderId) {
    let res = await this.post(
      `${this.baseUrl}/favorite_folder`,
      `type=move&folder_id=${encodeURIComponent(folderId)}&aid=${encodeURIComponent(comicId)}`,
    );
    let json = null;
    try {
      json = JSON.parse(res);
    } catch (e) {}
    if (json && json.status === "fail") {
      throw json.msg ?? "Failed to move favorite";
    }
    return json || {};
  }

  async isComicInFolder(comicId, folderId) {
    let order = this.loadSetting("favoriteOrder") || "mr";
    let page = 1;
    while (page <= 100) {
      let res = await this.get(
        `${this.baseUrl}/favorite?folder_id=${encodeURIComponent(folderId)}&page=${page}&o=${encodeURIComponent(order)}`,
      );
      let json = JSON.parse(res);
      let list = json.list ?? [];
      if (list.some((e) => String(e.id ?? e.aid) === String(comicId))) {
        return true;
      }
      let total = Number(json.total) || 0;
      let maxPage = Math.max(1, Math.ceil(total / 20));
      if (page >= maxPage || list.length === 0) {
        return false;
      }
      page++;
    }
    return false;
  }

  // favorite related
  favorites = {
    multiFolder: true,
    /**
     * add or delete favorite.
     * throw `Login expired` to indicate login expired, App will automatically re-login and re-add/delete favorite
     * @param comicId {string}
     * @param folderId {string}
     * @param isAdding {boolean} - true for add, false for delete
     * @param favoriteId {string?} - [Comic.favoriteId]
     * @returns {Promise<any>} - return any value to indicate success
     */
    addOrDelFavorite: async (comicId, folderId, isAdding, favoriteId) => {
      let id = this.normalizeId(comicId);
      if (!/^\d+$/.test(String(id))) {
        throw "Invalid comic id";
      }
      let targetFolder = folderId ? String(folderId) : "0";
      let cached = this.favoriteFolderCache.get(id);
      let alreadyFavorite = Array.isArray(cached)
        ? cached.length > 0
        : undefined;
      if (isAdding) {
        if (alreadyFavorite === true) {
          if (targetFolder !== "0") {
            await this.moveFavorite(id, targetFolder);
            this.favoriteFolderCache.set(id, [targetFolder]);
          }
          return "ok";
        }
        let result = await this.toggleFavorite(id);
        if (result.type === "remove") {
          // Already favorited: restore, then move to target folder.
          await this.toggleFavorite(id);
        }
        if (targetFolder !== "0") {
          await this.moveFavorite(id, targetFolder);
        }
        this.favoriteFolderCache.set(id, [targetFolder]);
        this.comicFavoriteCache.set(id, true);
        return "ok";
      }
      if (alreadyFavorite === false) {
        throw "Not favorited";
      }
      let result = await this.toggleFavorite(id);
      if (result.type === "add") {
        // Was not favorited: restore original state and fail.
        await this.toggleFavorite(id);
        throw "Not favorited";
      }
      this.favoriteFolderCache.set(id, []);
      this.comicFavoriteCache.set(id, false);
      return "ok";
    },
    /**
     * load favorite folders.
     * throw `Login expired` to indicate login expired, App will automatically re-login retry.
     * if comicId is not null, return favorite folders which contains the comic.
     * @param comicId {string?}
     * @returns {Promise<{folders: {[p: string]: string}, favorited: string[]}>} - `folders` is a map of folder id to folder name, `favorited` is a list of folder id which contains the comic
     */
    loadFolders: async (comicId) => {
      const folderCacheTTL = 5 * 60 * 1000;
      let folders;
      let folderList;
      if (
        this.folderCache &&
        Date.now() - this.folderCache.ts < folderCacheTTL
      ) {
        folders = this.folderCache.folders;
        folderList = this.folderCache.folderList;
      } else {
        let res = await this.get(`${this.baseUrl}/favorite`);
        let json = JSON.parse(res);
        folders = {
          0: this.translate("All"),
        };
        folderList = Array.isArray(json.folder_list) ? json.folder_list : [];
        for (let e of folderList) {
          if (e && e.FID !== undefined && e.FID !== null) {
            folders[e.FID.toString()] = e.name ?? e.FID.toString();
          }
        }
        this.folderCache = {
          ts: Date.now(),
          folders: folders,
          folderList: folderList,
        };
      }
      let favorited = [];
      if (comicId) {
        let id = this.normalizeId(comicId);
        if (/^\d+$/.test(String(id))) {
          if (this.favoriteFolderCache.has(id)) {
            favorited = this.favoriteFolderCache.get(id);
          } else {
            let isFavorite = this.comicFavoriteCache.get(id);
            if (isFavorite === undefined) {
              try {
                let albumRes = await this.get(
                  `${this.baseUrl}/album?id=${encodeURIComponent(id)}`,
                );
                let album = JSON.parse(albumRes);
                isFavorite = !!(album.is_favorite ?? false);
                this.comicFavoriteCache.set(id, isFavorite);
              } catch (e) {
                if (e === "Login expired") throw e;
                isFavorite = null;
              }
            }
            if (isFavorite === false) {
              favorited = [];
            } else {
              let found = [];
              for (let e of folderList) {
                let fid =
                  e && e.FID !== undefined && e.FID !== null
                    ? e.FID.toString()
                    : "";
                if (!fid) continue;
                try {
                  if (await this.isComicInFolder(id, fid)) {
                    found.push(fid);
                  }
                } catch (e) {
                  if (e === "Login expired") throw e;
                }
              }
              if (found.length === 0) {
                if (isFavorite === true) {
                  found = ["0"];
                } else {
                  try {
                    if (await this.isComicInFolder(id, "0")) {
                      found = ["0"];
                    }
                  } catch (e) {
                    if (e === "Login expired") throw e;
                  }
                }
              }
              favorited = found;
            }
            this.favoriteFolderCache.set(id, favorited);
          }
        }
      }
      return {
        folders: folders,
        favorited: favorited,
      };
    },
    /**
     * add a folder
     * @param name {string}
     * @returns {Promise<any>} - return any value to indicate success
     */
    addFolder: async (name) => {
      await this.post(
        `${this.baseUrl}/favorite_folder`,
        `type=add&folder_name=${encodeURIComponent(name)}`,
      );
      this.folderCache = null;
      this.favoriteFolderCache.clear();
    },
    /**
     * delete a folder
     * @param folderId {string}
     * @returns {Promise<void>} - return any value to indicate success
     */
    deleteFolder: async (folderId) => {
      await this.post(
        `${this.baseUrl}/favorite_folder`,
        `type=del&folder_id=${encodeURIComponent(folderId)}`,
      );
      this.folderCache = null;
      this.favoriteFolderCache.clear();
    },
    /**
     * load comics in a folder
     * throw `Login expired` to indicate login expired, App will automatically re-login retry.
     * @param page {number}
     * @param folder {string?} - folder id, null for non-multi-folder
     * @returns {Promise<{comics: Comic[], maxPage: number}>}
     */
    loadComics: async (page, folder) => {
      let order = this.loadSetting("favoriteOrder") || "mr";
      let folderId = folder ? String(folder) : "0";
      let res = await this.get(
        `${this.baseUrl}/favorite?folder_id=${encodeURIComponent(folderId)}&page=${page}&o=${encodeURIComponent(order)}`,
      );
      let json = JSON.parse(res);
      let total = Number(json.total) || 0;
      let maxPage = Math.max(1, Math.ceil(total / 20));
      let comics = this.parseComicList(json.list ?? []);
      return {
        comics: comics,
        maxPage: maxPage,
      };
    },
    singleFolderForSingleComic: true,
  };

  /// single comic related
  comic = {
    /**
     * load comic info
     * @param id {string}
     * @returns {Promise<ComicDetails>}
     */
    loadInfo: async (id) => {
      id = this.normalizeId(id);
      let res = await this.get(
        `${this.baseUrl}/album?id=${encodeURIComponent(id)}`,
      );
      let data = JSON.parse(res);
      let seriesId = data.series_id;
      if (
        seriesId !== undefined &&
        seriesId !== null &&
        String(seriesId) !== "0" &&
        String(seriesId) !== String(id)
      ) {
        id = String(seriesId);
        res = await this.get(
          `${this.baseUrl}/album?id=${encodeURIComponent(id)}`,
        );
        data = JSON.parse(res);
      }
      let authors = this.toList(data.author);
      let works = this.toList(data.works);
      let actors = this.toList(data.actors);
      let chapters = new Map();
      let series = Array.isArray(data.series) ? data.series.slice() : [];
      series.sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0));
      for (let e of series) {
        let title = this.toText(e.name ?? "").trim();
        if (title.length === 0) {
          title = `第${e.sort}話`;
        }
        let epId = e.id !== undefined && e.id !== null ? e.id.toString() : "";
        if (epId) {
          chapters.set(epId, title);
        }
      }
      let albumId =
        data.id !== undefined && data.id !== null ? String(data.id) : id;
      if (chapters.size === 0) {
        chapters.set(albumId, "第1話");
      }
      let tags = this.toList(data.tags);
      let relatedList = Array.isArray(data["related_list"])
        ? data["related_list"]
        : [];
      let related = relatedList
        .filter((e) => e && (e.id !== undefined && e.id !== null))
        .map((e) => {
          let rid = this.normalizeId(e.id);
          return new Comic({
            id: rid,
            title: this.toText(e.name),
            subtitle: this.toText(e.author ?? ""),
            cover: this.getCoverUrl(rid),
            description: this.toText(e.description ?? ""),
          });
        });
      let uploadTime = this.formatDate(data.addtime);
      let updateTime = this.formatDate(data.update_at) || uploadTime;
      let isFavorite = !!(data.is_favorite ?? data.isFavorite ?? false);
      this.comicFavoriteCache.set(albumId, isFavorite);
      let view = [];
      if (data.total_views !== undefined && data.total_views !== null) {
        view = [String(data.total_views)];
      }
      return new ComicDetails({
        title: this.toText(data.name),
        cover: this.getCoverUrl(albumId),
        description: this.toText(data.description ?? ""),
        likesCount: this.parseCount(data.likes),
        commentCount: this.parseCount(data.comment_total),
        chapters: chapters,
        tags: {
          Author: authors,
          Tag: tags,
          Work: works,
          Actor: actors,
          View: view,
        },
        recommend: related,
        isFavorite: isFavorite,
        isLiked: !!(data.liked ?? false),
        updateTime: updateTime,
        uploadTime: uploadTime,
      });
    },
    /**
     * load images of a chapter
     * @param comicId {string}
     * @param epId {string?}
     * @returns {Promise<{images: string[]}>}
     */
    loadEp: async (comicId, epId) => {
      let res = await this.get(`${this.baseUrl}/chapter?id=${epId}`);
      let data = JSON.parse(res);
      let images = data.images.map((e) => this.getImageUrl(epId, e));
      return {
        images: images,
      };
    },
    /**
     * [Optional] provide configs for an image loading
     * @param url
     * @param comicId
     * @param epId
     * @returns {{} | Promise<{}>}
     */
    onImageLoad: (url, comicId, epId) => {
      const scrambleId = 220980;
      let pictureName = "";
      for (let i = url.length - 1; i >= 0; i--) {
        if (url[i] === "/") {
          pictureName = url.substring(i + 1, url.length - 5);
          break;
        }
      }
      epId = Number(epId);
      let num = 0;
      if (epId < scrambleId) {
        num = 0;
      } else if (epId < 268850) {
        num = 10;
      } else if (epId > 421926) {
        let str = epId.toString() + pictureName;
        let bytes = Convert.encodeUtf8(str);
        let hash = Convert.md5(bytes);
        let hashStr = Convert.hexEncode(hash);
        let charCode = hashStr.charCodeAt(hashStr.length - 1);
        let remainder = charCode % 8;
        num = remainder * 2 + 2;
      } else {
        let str = epId.toString() + pictureName;
        let bytes = Convert.encodeUtf8(str);
        let hash = Convert.md5(bytes);
        let hashStr = Convert.hexEncode(hash);
        let charCode = hashStr.charCodeAt(hashStr.length - 1);
        let remainder = charCode % 10;
        num = remainder * 2 + 2;
      }
      if (num <= 1) {
        return {
          headers: this.getImgHeaders(),
        };
      }
      return {
        headers: this.getImgHeaders(),
        // gif 图片不需要修改
        modifyImage: url.endsWith(".gif")
          ? null
          : `
                    let modifyImage = (image) => {
                        const num = ${num}
                        let blockSize = Math.floor(image.height / num)
                        let remainder = image.height % num
                        let blocks = []
                        for(let i = 0; i < num; i++) {
                            let start = i * blockSize
                            let end = start + blockSize + (i !== num - 1 ? 0 : remainder)
                            blocks.push({
                                start: start,
                                end: end
                            })
                        }
                        let res = Image.empty(image.width, image.height)
                        let y = 0
                        for(let i = blocks.length - 1; i >= 0; i--) {
                            let block = blocks[i]
                            let currentHeight = block.end - block.start
                            res.fillImageRangeAt(0, y, image, 0, block.start, image.width, currentHeight)
                            y += currentHeight
                        }
                        return res
                    }
                `,
      };
    },
    /**
     * [Optional] provide configs for a thumbnail loading
     * @param url {string}
     * @returns {{}}
     */
    onThumbnailLoad: (url) => {
      return {
        headers: this.getImgHeaders(),
      };
    },
    /**
     * [Optional] like or unlike a comic
     * @param id {string}
     * @param isLike {boolean} - true for like, false for unlike
     * @returns {Promise<void>}
     */
    likeComic: async (id, isLike) => {
      id = this.normalizeId(id);
      let res = await this.post(
        `${this.baseUrl}/like`,
        `id=${encodeURIComponent(id)}`,
      );
      let json = JSON.parse(res);
      if (
        (json.code !== undefined && json.code !== 200) ||
        json.status === "error" ||
        json.status === "fail"
      ) {
        throw json.msg ?? "Failed to like/unlike comic";
      }
      return "ok";
    },
    /**
     * [Optional] load comments
     * @param comicId {string}
     * @param subId {string?} - ComicDetails.subId
     * @param page {number}
     * @param replyTo {string?} - commentId to reply, not null when reply to a comment
     * @returns {Promise<{comments: Comment[], maxPage: number?}>}
     */
    loadComments: async (comicId, subId, page, replyTo) => {
      comicId = this.normalizeId(comicId);
      if (replyTo) {
        let target = String(this.normalizeId(replyTo));
        if (page > 1) {
          return {
            comments: [],
            maxPage: 1,
          };
        }
        let replies = this.commentReplyCache.get(target);
        if (!replies) {
          let current = 1;
          let totalPages = 1;
          while (current <= totalPages && current <= 50) {
            let res = await this.get(
              `${this.baseUrl}/forum?mode=manhua&aid=${encodeURIComponent(comicId)}&page=${current}`,
            );
            let json = JSON.parse(res);
            let list = Array.isArray(json.list) ? json.list : [];
            this.cacheCommentReplies(list);
            if (this.commentReplyCache.has(target)) {
              replies = this.commentReplyCache.get(target);
              break;
            }
            if (current === 1) {
              let total = this.parseCount(json.total ?? list.length);
              totalPages = Math.max(1, Math.ceil(total / 10));
            }
            if (list.length === 0) break;
            current++;
          }
        }
        return {
          comments: (Array.isArray(replies) ? replies : []).map((e) =>
            this.parseComment(e),
          ),
          maxPage: 1,
        };
      }
      let res = await this.get(
        `${this.baseUrl}/forum?mode=manhua&aid=${encodeURIComponent(comicId)}&page=${page}`,
      );
      let json = JSON.parse(res);
      let list = Array.isArray(json.list) ? json.list : [];
      this.cacheCommentReplies(list);
      let total = this.parseCount(json.total ?? list.length);
      return {
        comments: list.map((e) => this.parseComment(e)),
        maxPage: Math.max(1, Math.ceil(total / 10)),
      };
    },
    /**
     * [Optional] send a comment, return any value to indicate success
     * @param comicId {string}
     * @param subId {string?} - ComicDetails.subId
     * @param content {string}
     * @param replyTo {string?} - commentId to reply, not null when reply to a comment
     * @returns {Promise<any>}
     */
    sendComment: async (comicId, subId, content, replyTo) => {
      comicId = this.normalizeId(comicId);
      let body = `aid=${encodeURIComponent(comicId)}&comment=${encodeURIComponent(content)}`;
      if (replyTo) {
        body += `&comment_id=${encodeURIComponent(this.normalizeId(replyTo))}`;
      }
      let res = await this.post(`${this.baseUrl}/comment`, body);
      let json = JSON.parse(res);
      if (json.status === "fail") {
        throw json.msg ?? "Failed to send comment";
      }
      this.commentReplyCache.clear();
      return "ok";
    },
    // {string?} - regex string, used to identify comic id from user input
    idMatch: "^(\\d+|jm\\d+)$",
    link: {
      domains: [
        "18comic.vip",
        "18comic.org",
        "18comic.biz",
        "18comic.ink",
        "jmcomicgo.org",
        "jm365.work",
      ],
      linkToId: (url) => {
        let text = String(url);
        let match =
          text.match(/\/album\/(\d+)/i) ||
          text.match(/\/photo\/(\d+)/i) ||
          text.match(/[?&](?:aid|id)=(\d+)/i);
        return match ? match[1] : null;
      },
    },
    /**
     * [Optional] Handle tag click event
     * @param namespace {string}
     * @param tag {string}
     * @returns {{action: string, keyword: string, param: string?}}
     */
    onClickTag: (namespace, tag) => {
      return {
        action: "search",
        keyword: tag,
      };
    },
  };

  /*
    [Optional] settings related
    Use this.loadSetting to load setting
    ```
    let setting1Value = this.loadSetting('setting1')
    console.log(setting1Value)
    ```
     */
  settings = {
    refreshDomains: {
      title: "Refresh Domain List",
      type: "callback",
      buttonText: "Refresh",
      callback: () => this.refreshApiDomains(true),
    },
    refreshDomainsOnStart: {
      title: "Refresh Domain List on Startup",
      type: "switch",
      default: true,
    },
    apiDomain: {
      title: "Api Domain",
      type: "select",
      options: [
        {
          value: "1",
        },
        {
          value: "2",
        },
        {
          value: "3",
        },
        {
          value: "4",
        },
      ],
      default: "1",
    },
    imageStream: {
      title: "Image Stream",
      type: "select",
      options: [
        {
          value: "1",
        },
        {
          value: "2",
        },
        {
          value: "3",
        },
        {
          value: "4",
        },
      ],
      default: "1",
    },
    favoriteOrder: {
      title: "Favorite Order",
      type: "select",
      options: [
        {
          value: "mr",
          text: "Add Time",
        },
        {
          value: "mp",
          text: "Update Time",
        },
      ],
      default: "mr",
    },
    dailyCheckInTask: {
      title: "Daily Check-in Task",
      type: "switch",
      default: false,
    },
    dailyCheckIn: {
      title: "Manual Check-In",
      type: "callback",
      buttonText: "Check-In",
      callback: () => this.dailyCheckIn(),
    },
  };

  // [Optional] translations for the strings in this config
  translation = {
    zh_CN: {
      "Refresh Domain List": "刷新域名列表",
      Refresh: "刷新",
      "Refresh Domain List on Startup": "启动时刷新域名列表",
      "Api Domain": "Api域名",
      "Image Stream": "图片分流",
      "Favorite Order": "收藏夹排序",
      "Daily Check-in Task": "每日自动签到",
      "Manual Check-In": "手动签到",
      "Check-In": "签到",
      "Add Time": "添加时间",
      "Update Time": "更新时间",
      All: "全部",
      Author: "作者",
      Tag: "标签",
      Work: "作品",
      Actor: "角色",
      View: "浏览量",
      "Please login first": "请先登录",
    },
    zh_TW: {
      "Refresh Domain List": "刷新域名列表",
      Refresh: "刷新",
      "Refresh Domain List on Startup": "啟動時刷新域名列表",
      "Api Domain": "Api域名",
      "Image Stream": "圖片分流",
      "Favorite Order": "收藏夾排序",
      "Daily Check-in Task": "每日自動簽到",
      "Manual Check-In": "手動簽到",
      "Check-In": "簽到",
      "Add Time": "添加時間",
      "Update Time": "更新時間",
      All: "全部",
      Author: "作者",
      Tag: "標籤",
      Work: "作品",
      Actor: "角色",
      View: "瀏覽量",
      "Please login first": "請先登入",
    },
  };
}
