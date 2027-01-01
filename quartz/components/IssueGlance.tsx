// 「本期速览」：替代右侧目录。不重复正文标题，只给正文没有的信息：
// 本期几条、各是什么类型（分类色条）、每条的主角和来源、阅读进度、上一期/下一期。
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { FullSlug, resolveRelative } from "../util/path"
import { classNames } from "../util/lang"
import style from "./styles/issueGlance.scss"
// @ts-ignore
import script from "./scripts/issueGlance.inline"

type Lang = "cn" | "jp" | "en"
type Cat = "robot" | "security" | "law" | "research" | "model" | "product" | "other"

const CAT_ORDER: Cat[] = ["product", "model", "research", "security", "law", "robot", "other"]
const CAT_LABEL: Record<Lang, Record<Cat, string>> = {
  cn: { product: "产品", model: "模型", research: "研究", security: "安全", law: "监管与诉讼", robot: "机器人", other: "其他" },
  jp: { product: "製品", model: "モデル", research: "研究", security: "セキュリティ", law: "規制・訴訟", robot: "ロボット", other: "その他" },
  en: { product: "Product", model: "Model", research: "Research", security: "Security", law: "Policy & law", robot: "Robotics", other: "Other" },
}
const UI: Record<Lang, { title: string; items: (n: number) => string; prev: string; next: string; read: string }> = {
  cn: { title: "本期速览", items: (n) => `${n} 条新闻`, prev: "上一期", next: "下一期", read: "已读" },
  jp: { title: "今日のまとめ", items: (n) => `ニュース ${n} 本`, prev: "前の号", next: "次の号", read: "既読" },
  en: { title: "At a glance", items: (n) => `${n} stories`, prev: "Previous", next: "Next", read: "Read" },
}
const WEEKDAY: Record<Lang, string[]> = {
  cn: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  jp: ["日", "月", "火", "水", "木", "金", "土"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
}

// 分类：按标题关键词，从上往下第一个命中的算数
const RULES: [Cat, RegExp][] = [
  ["robot", /【机器人】|【ロボット】|\[Robotics\]|机器人|ロボット|robot/i],
  ["security", /恶意代码|悪意のあるコード|malicious code|上传本地|手元のコードを送信|uploads local|偷走|盗まれ|stolen|漏らす|leaked|设备检测|端末チェック|device check|隐私|审核员|プライバシー|レビュー担当|privacy|reviewers|入侵|泄露|漏洞|明文|未经授权|侵入|流出|平文|無断|弱点|breach|leak|plain text|without permission|weakness|vulnerab|hack/i],
  ["law", /明尼苏达|ミネソタ|Minnesota|AI law|家长同意|保護者の同意|parental consent|新法|new .*laws|高等法院|高裁|High Court|诉讼|起诉|法官|草案|欧盟|罚|监管|提訴|訴訟|規制|罰金|EU |sue|class action|judge|regulat|fine|crack down|收紧|制限/i],
  ["research", /牛津|オックスフォード|Oxford|证明|証明|proof|研究|论文|猜想|调查|論文|予想|調査|research|paper|conjecture|investigation|study/i],
  ["model", /模型|モデル|model|Gemini \d|Fable|Mythos|GPT-?\d|Llama|Muse/],
  ["product", /关停的|終了した|shut down|内测|テストを開始|starts testing|アプリ|推出|上线|发布|应用|発表|提供開始|公開|launch|release|app|arrive/i],
]
const classify = (t: string): Cat => RULES.find(([, re]) => re.test(t))?.[0] ?? "other"

// 主角：常见公司/机构，找不到就用来源网站
const ENTITIES: [RegExp, string][] = [
  [/ProjectDiscovery/, "ProjectDiscovery"], [/明尼苏达|ミネソタ|Minnesota/, "Minnesota"], [/AI 法草案|AI法の草案|China publishes the draft/, "China"], [/TechCrunch/, "TechCrunch"],
  [/CarEdge|车行砍价|車の値段を交渉|haggles with car dealers/, "CarEdge"], [/River AI/, "River AI"], [/京东|JD\.com/, "JD.com"],
  [/加州|カリフォルニア|California/, "California"], [/牛津|オックスフォード|Oxford/, "Oxford"], [/国会研究处|議会調査局|Congress.s research service/, "US Congress"], [/SpaceX/, "SpaceX"],
  [/SomebodyGPT/, "SomebodyGPT"], [/Kakao/, "Kakao"], [/Otter/, "Otter"], [/朗兰兹|ラングランズ|Langlands/, "Langlands"], [/Delhi High Court|デリー高裁/, "India"],
  [/新加坡|シンガポール|Singapore/, "Singapore"], [/Arnold Kling/, "Arnold Kling"],
  [/斯坦福|スタンフォード|Stanford/, "Stanford"], [/Canva/, "Canva"], [/日本首相|日本の首相|Japan.s prime minister|昭岛|昭島|Akishima/, "Japan"], [/奥兰多|オーランド|Orlando/, "Orlando Health"],
  [/待办应用 Things|ToDoアプリ Things|app Things/, "Things"], [/日本内阁|日本政府|Japan's cabinet/, "Japan"], [/印度|インド政府|India asks/, "India"],
  [/卡内基梅隆|カーネギーメロン|CMU/, "CMU"], [/ViewNeXt/, "ViewNeXt"], [/法国|フランス|France/, "France"],
  [/沃尔玛|ウォルマート|Walmart/, "Walmart"], [/纽约市公立学校|ニューヨーク市の公立学校|New York City public schools/, "NYC schools"], [/科技从业者|テック業界で働く人|tech workers/, "Tech workers"], [/美国 11 月裁员|米国の11月の人員削減|US job cuts/, "US layoffs"], [/金融「最后一考」|金融の「最後の試験」|Finance "last exam"/, "Finance exam"], [/Unit 42|Palo Alto/, "Unit 42"], [/ChatGPT/, "ChatGPT"], [/普渡|Pudu/, "Pudu"], [/Claude Duet/, "Anthropic"], [/TRACE/, "US Congress"], [/极智嘉|Geekplus/, "Geekplus"], [/GitLab/, "GitLab"], [/AI 购物 App Perfect|AI ショッピングアプリ Perfect|AI shopping app/, "Perfect"], [/Group-IB/, "Group-IB"], [/塞进搜索词|検索語に紛れ込ませる|search queries/, "Search study"], [/Character\.AI/, "Character.AI"], [/高通|Qualcomm/, "Qualcomm"], [/PSIVal|Meta 新评测|Meta の新しい評価|Meta's new benchmark/, "Meta"], [/AI 聊天玩具|AI チャット搭載のおもちゃ|AI chatbot toys/, "AI toys"], [/Chainalysis/, "Chainalysis"], [/工信部|工業情報化部|MIIT/, "China MIIT"],
  [/台积电|TSMC/, "TSMC"], [/\b1X\b/, "1X"],
  [/Cognition/, "Cognition"], [/高盛|Goldman/, "Goldman Sachs"], [/Black Forest|Flux/, "Black Forest Labs"], [/兵器工业|兵器工業|Norinco/, "Norinco"],
  [/Salesforce/, "Salesforce"], [/\bNSA\b/, "NSA"], [/Motional/, "Motional"],
  [/Anthropic/, "Anthropic"], [/\bIBM\b/, "IBM"], [/OpenAI/, "OpenAI"], [/DeepMind/, "DeepMind"],
  [/谷歌|Google|Gemini/, "Google"], [/\bMeta\b/, "Meta"], [/微软|Microsoft/, "Microsoft"],
  [/英伟达|NVIDIA|Nvidia/, "NVIDIA"], [/苹果|Apple/, "Apple"], [/亚马逊|Amazon/, "Amazon"],
  [/DeepSeek/, "DeepSeek"], [/Notion/, "Notion"], [/xAI/, "xAI"], [/Mistral/, "Mistral"],
  [/Fireworks/, "Fireworks"], [/Cubist|Point72/, "Cubist"], [/Suno/, "Suno"],
  [/欧盟|\bEU\b/, "EU"], [/上海交|Shanghai Jiao/, "SJTU"], [/Nature Will/, "Nature Will"],
  [/Allen|AI2|Ai2/, "Ai2"], [/美联航|United Airlines|ユナイテッド航空/, "United"],
  [/Spotify/, "Spotify"], [/Hermes/, "Hermes"], [/腾讯|テンセント|Tencent/, "Tencent"],
  [/三星|サムスン|Samsung/, "Samsung"], [/Agile Robots/, "Agile Robots"], [/\bAIE\b/, "AIE"], [/Edge0/, "Edge0"],
  [/llama\.cpp/, "llama.cpp"], [/Cursor/, "Cursor"], [/\bFAA\b/, "FAA"], [/Sierra/, "Sierra"],
  [/阿里|アリババ|Alibaba|Qwen|通义/, "Alibaba"], [/特斯拉|テスラ|Tesla/, "Tesla"], [/朝鲜|北朝鮮|North Korea/, "North Korea"],
  [/Lovable/, "Lovable"], [/tiny-voca/, "tiny-voca"], [/Waymo/, "Waymo"], [/Java4Shell|Java の深刻|Java 高危|critical Java/, "Java4Shell"], [/哈佛|ハーバード|Harvard/, "Harvard"], [/\bAlpha\b/, "Alpha School"], [/Hacker News/, "Hacker News"], [/公司 Foundation|の Foundation|maker Foundation|Foundation Robotics/, "Foundation"], [/Genesis AI/, "Genesis AI"],
  [/Chrome/, "Chrome"], [/3 家银行|3銀行|more US banks/, "US banks"], [/薯片|ポテトチップス|bag of chips/, "Omnilert"],
  [/Thinking Machines/, "Thinking Machines"], [/METR/, "METR"], [/Kyutai/, "Kyutai"], [/特朗普|トランプ|Trump/, "US-China"],
  [/诱饵|おとり|bait/, "Dragos"], [/药厂|製薬|drugmakers/, "Pharma"], [/Leumi|レウミ/, "Leumi"], [/西门子|シーメンス|Siemens/, "Siemens"],
  [/Docker/, "Docker"], [/TerraFirma/, "TerraFirma"], [/OpenRouter/, "OpenRouter"], [/CAA/, "CAA"], [/Muru/, "Muru"], [/数据中心用电|データセンターの電力|data center power/, "Data centers"],
  [/Tidal/, "Tidal"], [/PrismML|Bonsai/, "PrismML"], [/GlanceNav/, "UCF"],
  [/瑞士|スイス|Switzerland/, "Switzerland"], [/MiniMax|Talkie/, "MiniMax"], [/SAP/, "SAP"], [/Neuralink/, "Neuralink"], [/Entangle/, "Entangle"],
  [/欧洲央行|欧州中央銀行|ECB/, "ECB"], [/Nielsen/, "Nielsen"], [/Kokotajlo|Dwarkesh/, "Dwarkesh"], [/英国|英国下院|UK Commons/, "UK"],
  [/高德纳|クヌース|Knuth/, "Knuth"], [/Lute/, "Lute"], [/肯尼亚|ケニア|Kenya/, "Kenya"],
  [/Stripe/, "Stripe"],
  [/俄亥俄|オハイオ|Ohio/, "Ohio"], [/纽约时报|ニューヨーク・タイムズ|New York Times/, "NYT"], [/英飞凌|Infineon/, "Infineon"],
  [/Grok/, "xAI"], [/新人岗位|新人の採用|entry-level hiring/, "RAISE US"], [/自变量|X Square/, "X Square"], [/韩国|韓国|South Korea/, "Korea"],
]
// 机构名按语言显示
const LOCAL: Record<string, Partial<Record<Lang, string>>> = {
  Stanford: { cn: "斯坦福", jp: "スタンフォード" },
  SJTU: { cn: "上海交大", jp: "上海交通大学" },
  "NYC schools": { cn: "纽约市学校", jp: "NY市の学校" }, "Tech workers": { cn: "科技从业者", jp: "テック業界の働き手" },
  EU: { cn: "欧盟" }, TSMC: { cn: "台积电" }, Walmart: { cn: "沃尔玛", jp: "ウォルマート" },
  CMU: { cn: "卡内基梅隆", jp: "カーネギーメロン" }, France: { cn: "法国", jp: "フランス" },
  United: { cn: "美联航", jp: "ユナイテッド航空" },
  Tencent: { cn: "腾讯" }, Samsung: { cn: "三星" },
  Alibaba: { cn: "阿里巴巴" }, Tesla: { cn: "特斯拉" },
  "North Korea": { cn: "朝鲜", jp: "北朝鮮" },
  "US banks": { cn: "美国银行业", jp: "米銀行" },
  "US-China": { cn: "中美", jp: "米中" },
  Pharma: { cn: "药企", jp: "製薬大手" }, Siemens: { cn: "西门子", jp: "シーメンス" },
  "Data centers": { cn: "数据中心", jp: "データセンター" },
  "X Square": { cn: "自变量" }, Korea: { cn: "韩国", jp: "韓国" },
  "JD.com": { cn: "京东" }, Minnesota: { cn: "明尼苏达州", jp: "ミネソタ州" }, China: { cn: "中国", jp: "中国" },
  California: { cn: "加州", jp: "カリフォルニア" }, Oxford: { cn: "牛津大学", jp: "オックスフォード大" },
  Langlands: { cn: "朗兰兹纲领", jp: "ラングランズ" },
  Singapore: { cn: "新加坡", jp: "シンガポール" }, Japan: { cn: "日本", jp: "日本" }, India: { cn: "印度", jp: "インド" },
  Switzerland: { cn: "瑞士", jp: "スイス" },
  "Goldman Sachs": { cn: "高盛" }, Norinco: { cn: "兵器工业集团", jp: "中国兵器工業" },
}
// 一条标题里的主角（挂历页也用）
export const entitiesOf = (t: string, lang: Lang): string[] => {
  let hits = ENTITIES.filter(([re]) => re.test(t)).map(([, n]) => LOCAL[n]?.[lang] ?? n)
  if (!hits.length && /Claude/.test(t)) hits = ["Anthropic"]
  return [...new Set(hits)]
}
const entityOf = (t: string, lang: Lang, href?: string) => {
  const hits = entitiesOf(t, lang)
  const uniq = [...new Set(hits)].slice(0, 2)
  if (uniq.length) return uniq.join(" · ")
  return href ? domainOf(href) : ""
}
const domainOf = (href: string) => {
  try {
    return new URL(href).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}
const text = (n: any): string =>
  n.type === "text" ? n.value : (n.children ?? []).map(text).join("")

interface Options {
  variant: "full" | "compact"
}

export default ((opts?: Partial<Options>) => {
  const variant = opts?.variant ?? "compact"
  const IssueGlance: QuartzComponent = ({ fileData, tree, allFiles, displayClass }: QuartzComponentProps) => {
    const slug = fileData.slug ?? ""
    const m = slug.match(/^(cn|jp|en)\/(\d{4}-\d{2}-\d{2})$/)
    if (!m) return null
    const lang = m[1] as Lang
    const date = m[2]

    const items = ((tree as any).children ?? [])
      .filter((n: any) => n.type === "element" && n.tagName === "h3")
      .map((h: any) => {
        const a = (h.children ?? []).find((c: any) => c.tagName === "a" && c.properties?.href?.startsWith("http"))
        const title = text(h).trim()
        const href = a?.properties?.href as string | undefined
        return { id: h.properties?.id as string, cat: classify(title), who: entityOf(title, lang, href), src: href ? domainOf(href) : "" }
      })
    if (!items.length) return null

    const counts = CAT_ORDER.map((c) => [c, items.filter((i: any) => i.cat === c).length] as const).filter(([, n]) => n > 0)

    const days = allFiles
      .map((f) => f.slug ?? "")
      .filter((s) => new RegExp(`^${lang}/\\d{4}-\\d{2}-\\d{2}$`).test(s))
      .sort()
    const idx = days.indexOf(slug)
    const prev = idx > 0 ? days[idx - 1] : undefined
    const next = idx >= 0 && idx < days.length - 1 ? days[idx + 1] : undefined
    const d = new Date(date + "T00:00:00Z")
    const t = UI[lang]

    return (
      <nav class={classNames(displayClass, "issue-glance", `ig-${variant}`)} aria-label={t.title}>
        <header class="ig-head">
          <div class="ig-date">
            <span class="ig-md">{`${d.getUTCMonth() + 1}.${d.getUTCDate()}`}</span>
            <span class="ig-wd">{WEEKDAY[lang][d.getUTCDay()]}</span>
          </div>
          <div class="ig-sub">
            <span class="ig-title">{t.title}</span>
            <span class="ig-count">{t.items(items.length)}</span>
          </div>
        </header>

        {variant === "full" && (
          <div class="ig-mix">
            <div class="ig-bar" aria-hidden="true">
              {counts.map(([c, n]) => (
                <span class={`cat-${c}`} style={`flex:${n}`} />
              ))}
            </div>
            <ul class="ig-legend">
              {counts.map(([c, n]) => (
                <li class={`cat-${c}`}>
                  <i />
                  {CAT_LABEL[lang][c]} <b>{n}</b>
                </li>
              ))}
            </ul>
          </div>
        )}

        <ol class="ig-list">
          {items.map((it: any, i: number) => (
            <li class={`cat-${it.cat}`}>
              <a href={`#${it.id}`} data-for={it.id}>
                <span class="ig-num">{String(i + 1).padStart(2, "0")}</span>
                <span class="ig-body">
                  <span class="ig-who">{it.who}</span>
                  {variant === "full" && <span class="ig-meta">{CAT_LABEL[lang][it.cat as Cat]}{it.src && it.src !== it.who ? ` · ${it.src}` : ""}</span>}
                </span>
              </a>
            </li>
          ))}
        </ol>

        <div class="ig-progress" aria-hidden="true">
          <span class="ig-progress-bar" />
          <span class="ig-progress-text">
            {t.read} <b class="ig-read">0</b>/{items.length}
          </span>
        </div>

        <footer class="ig-nav">
          {prev ? (
            <a class="internal" href={resolveRelative(slug as FullSlug, prev as FullSlug)}>
              ← {t.prev}
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a class="internal" href={resolveRelative(slug as FullSlug, next as FullSlug)}>
              {t.next} →
            </a>
          ) : (
            <span />
          )}
        </footer>
      </nav>
    )
  }
  IssueGlance.css = style
  IssueGlance.afterDOMLoaded = script
  return IssueGlance
}) satisfies QuartzComponentConstructor
