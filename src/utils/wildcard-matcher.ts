export function wildcardToRegex(pattern: string): RegExp {
  const normalizedPattern = pattern.replace(/\\/g, "/");
  let regexStr = "";
  for (let i = 0; i < normalizedPattern.length; i++) {
    const char = normalizedPattern[i];
    if (char === "*") {
      if (normalizedPattern[i + 1] === "*") {
        if (normalizedPattern[i + 2] === "/") {
          regexStr += "(?:.*/)?";
          i += 2;
        } else {
          regexStr += ".*";
          i += 1;
        }
      } else {
        regexStr += "[^/]*";
      }
    } else if (char === "?") {
      regexStr += "[^/]";
    } else if (char === "/") {
      regexStr += "\\/";
    } else if ("\\.[]{}()^$+|".includes(char)) {
      regexStr += "\\" + char;
    } else {
      regexStr += char;
    }
  }
  return new RegExp(`^${regexStr}$`);
}

export function isPathMatched(path: string, patterns: string[]): boolean {
  const normalizedPath = path.replace(/\\/g, "/");
  return patterns.some((pattern) => {
    const regex = wildcardToRegex(pattern);
    return regex.test(normalizedPath);
  });
}

export function isPathAllowed(
  path: string,
  includePatterns?: string[],
  excludePatterns?: string[]
): boolean {
  if (excludePatterns && excludePatterns.length > 0) {
    if (isPathMatched(path, excludePatterns)) {
      return false;
    }
  }

  if (includePatterns && includePatterns.length > 0) {
    return isPathMatched(path, includePatterns);
  }

  return true;
}
