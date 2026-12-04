// robots.txt: a site's public note on which pages bots may read (the rules are in RFC 9309).
//
//   User-agent: *            ← who the group below is for ("*" = every bot)
//   Disallow: /checkout/     ← don't read pages starting with this
//   Allow: /checkout/help    ← except these (the longest matching rule wins)
//
// We follow the group that names our bot, otherwise the "*" group.

type Rule = { allow: boolean; pattern: string };

/** The rules that apply to `botName`, from robots.txt text. */
export function rulesFor(robotsTxt: string, botName: string): Rule[] {
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let current: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;

  for (const raw of robotsTxt.split(/\r?\n|\r/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      // Several User-agent lines in a row share one group.
      if (!current || !lastWasAgent) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === "allow" || key === "disallow") && current) {
      // "Disallow:" with nothing after it means "nothing is disallowed".
      if (value) current.rules.push({ allow: key === "allow", pattern: value });
      lastWasAgent = false;
    } else {
      lastWasAgent = false;
    }
  }

  const name = botName.toLowerCase();
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && name.includes(a)));
  const chosen = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

/** "*" matches anything, "$" at the end means "ends here". */
function matches(pattern: string, path: string) {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const regex = body
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${regex}${anchored ? "$" : ""}`).test(path);
}

/** Percent-encode the same way on both sides, so "/caf%C3%A9" and "/café" compare equal. */
const normalise = (s: string) => {
  try {
    return encodeURI(decodeURI(s));
  } catch {
    return s;
  }
};

/** May a bot with these rules read this path (path + query, e.g. "/dp/B0C?th=1")? */
export function isAllowed(rules: Rule[], pathAndQuery: string): boolean {
  const path = normalise(pathAndQuery);
  let best: Rule | null = null;
  for (const rule of rules) {
    const pattern = normalise(rule.pattern);
    if (!matches(pattern, path)) continue;
    // The most specific (longest) rule wins; on a tie, Allow wins.
    if (!best || pattern.length > best.pattern.length || (pattern.length === best.pattern.length && rule.allow)) best = { ...rule, pattern };
  }
  return best ? best.allow : true;
}
