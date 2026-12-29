/**
 * Runs student code in every language the Practice IDE offers.
 * - Python, JavaScript, TypeScript and SQL run inside the browser, in a worker
 *   where possible, so they are quick and do not depend on an outside service.
 * - HTML, CSS and React render as a live preview.
 * - Compiled languages go to public online compilers (see cloudRunner.ts).
 */
import { runInBrowser, runSql, RunnerUnavailableError } from './browserRunner';
import { runInCloud } from './cloudRunner';

export interface LanguageConfig {
  key: string;
  name: string;
  aliases: string[];
  judge0Id: number;
  wandboxCompiler?: string;
  file: string;
  badgeColor: string;
  version: string;
  starterCode: string;
}

export interface DetectedLanguage {
  languageKey: string;
  name: string;
  badgeColor: string;
  file: string;
  confidence: number;
}

export interface CompilationResult {
  success: boolean;
  stdout: string;
  stderr: string | null;
  compileOutput: string | null;
  executionTimeMs: number;
  memoryKb?: number;
  exitCode?: number;
  detectedLanguage?: string;
  previewHtml?: string;
  /** True when no compiler could be reached, so the code itself was never judged. */
  serviceUnavailable?: boolean;
  engine: 'judge0' | 'wandbox' | 'local';
}

export const SUPPORTED_LANGUAGES: Record<string, LanguageConfig> = {
  python: {
    key: 'python',
    name: 'Python',
    aliases: ['py', 'python3'],
    judge0Id: 71, // Python (3.8.1 / 3.10)
    file: 'main.py',
    badgeColor: 'sky',
    version: '3.10',
    starterCode: `# Python 3 Algorithm & Problem Solving
def greet(name: str) -> str:
    return f"Hello, {name}! Welcome to Shaivika LMS Compiler."

def fibonacci(n: int) -> list:
    seq = [0, 1]
    for _ in range(2, n):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

if __name__ == '__main__':
    print(greet("Developer"))
    print("Fibonacci Sequence:", fibonacci(8))
`,
  },
  c: {
    key: 'c',
    name: 'C',
    aliases: ['gcc'],
    judge0Id: 50, // C (GCC 9.2.0)
    wandboxCompiler: 'gcc-head',
    file: 'main.c',
    badgeColor: 'blue',
    version: 'GCC 9.2',
    starterCode: `#include <stdio.h>

int main() {
    printf("🚀 C Program Executing on Shaivika LMS!\\n");
    for (int i = 1; i <= 5; i++) {
        printf("Step %d: Processing memory chunk at index %d\\n", i, i * 16);
    }
    return 0;
}
`,
  },
  cpp: {
    key: 'cpp',
    name: 'C++',
    aliases: ['c++', 'g++'],
    judge0Id: 54, // C++ (GCC 9.2.0)
    wandboxCompiler: 'gcc-head',
    file: 'main.cpp',
    badgeColor: 'indigo',
    version: 'G++ 9.2',
    starterCode: `#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::cout << "⚡ C++ STL Container Engine\\n";
    std::vector<int> nums = {64, 34, 25, 12, 22, 11, 90};
    
    std::sort(nums.begin(), nums.end());
    
    std::cout << "Sorted Numbers: ";
    for (int n : nums) {
        std::cout << n << " ";
    }
    std::cout << "\\n";
    return 0;
}
`,
  },
  java: {
    key: 'java',
    name: 'Java',
    aliases: ['openjdk'],
    judge0Id: 62, // Java (OpenJDK 13.0.1)
    file: 'Main.java',
    badgeColor: 'amber',
    version: 'OpenJDK 15',
    starterCode: `public class Main {
    public static void main(String[] args) {
        System.out.println("☕ Java OOPs Execution Engine");
        String[] tracks = {"React Full-Stack", "Python AI", "DevOps & Cloud", "Data Structures"};
        for (int i = 0; i < tracks.length; i++) {
            System.out.printf("Track %d: %s%n", i + 1, tracks[i]);
        }
    }
}
`,
  },
  javascript: {
    key: 'javascript',
    name: 'JavaScript',
    aliases: ['js', 'node'],
    judge0Id: 63, // JavaScript (Node.js 12.14.0)
    file: 'index.js',
    badgeColor: 'yellow',
    version: 'Node.js 18',
    starterCode: `// JavaScript Live Runner
function calculateMetrics(data) {
  const sum = data.reduce((acc, val) => acc + val, 0);
  const avg = sum / data.length;
  return { sum, avg: avg.toFixed(2), count: data.length };
}

const metrics = calculateMetrics([85, 92, 78, 96, 88]);
console.log("Computation Results:", metrics);
`,
  },
  typescript: {
    key: 'typescript',
    name: 'TypeScript',
    aliases: ['ts'],
    judge0Id: 74, // TypeScript (3.7.4)
    file: 'index.ts',
    badgeColor: 'blue',
    version: 'TS 5.0',
    starterCode: `// TypeScript Static Typing
interface StudentRecord {
  id: string;
  name: string;
  score: number;
}

const student: StudentRecord = {
  id: 'STU-1042',
  name: 'Bhanu Prakash',
  score: 98
};

console.log(\`Student: \${student.name} | Score: \${student.score}%\`);
`,
  },
  go: {
    key: 'go',
    name: 'Go',
    aliases: ['golang'],
    judge0Id: 60, // Go (1.13.5)
    file: 'main.go',
    badgeColor: 'cyan',
    version: 'Go 1.20',
    starterCode: `package main

import "fmt"

func main() {
    fmt.Println("🔷 Go High-Performance Microservices Engine")
    message := "Concurrency with Go Routines"
    fmt.Printf("Status: %s\\n", message)
}
`,
  },
  rust: {
    key: 'rust',
    name: 'Rust',
    aliases: ['rs'],
    judge0Id: 73, // Rust (1.40.0)
    file: 'main.rs',
    badgeColor: 'orange',
    version: 'Rust 1.70',
    starterCode: `fn main() {
    println!("🦀 Rust Safe Memory Systems Engine");
    let numbers = vec![1, 2, 3, 4, 5];
    let sum: i32 = numbers.iter().sum();
    println!("Sum of numbers: {}", sum);
}
`,
  },
  csharp: {
    key: 'csharp',
    name: 'C#',
    aliases: ['cs', 'dotnet'],
    judge0Id: 51, // C# (Mono 6.6.0.161)
    file: 'Program.cs',
    badgeColor: 'purple',
    version: '.NET 6 / Mono',
    starterCode: `using System;

public class Program {
    public static void Main(string[] args) {
        Console.WriteLine("💜 C# / .NET Enterprise Sandbox");
        Console.WriteLine($"Current UTC Time: {DateTime.UtcNow}");
    }
}
`,
  },
  php: {
    key: 'php',
    name: 'PHP',
    aliases: [],
    judge0Id: 68, // PHP (7.4.1)
    file: 'index.php',
    badgeColor: 'violet',
    version: 'PHP 8.2',
    starterCode: `<?php
echo "🐘 PHP Backend Script\\n";
$user = ["name" => "Student", "role" => "Software Engineer"];
echo "Welcome, " . $user["name"] . "!\\n";
?>
`,
  },
  ruby: {
    key: 'ruby',
    name: 'Ruby',
    aliases: ['rb'],
    judge0Id: 72, // Ruby (2.7.0)
    file: 'main.rb',
    badgeColor: 'rose',
    version: 'Ruby 3.0',
    starterCode: `# Ruby Script
puts "💎 Ruby Dynamic Programming"
fruits = ["Apple", "Mango", "Blueberry"]
fruits.each_with_index do |fruit, idx|
  puts "#{idx + 1}. #{fruit}"
end
`,
  },
  bash: {
    key: 'bash',
    name: 'Bash',
    aliases: ['sh', 'shell'],
    judge0Id: 46, // Bash (5.0.0)
    file: 'script.sh',
    badgeColor: 'emerald',
    version: 'Bash 5.0',
    starterCode: `#!/bin/bash
echo "🐧 Linux Bash Automation Script"
echo "Active Shell: $SHELL"
for i in {1..4}; do
    echo "Running step $i..."
done
echo "Completed successfully!"
`,
  },
  kotlin: {
    key: 'kotlin',
    name: 'Kotlin',
    aliases: ['kt'],
    judge0Id: 78, // Kotlin (1.3.70)
    file: 'Main.kt',
    badgeColor: 'pink',
    version: 'Kotlin 1.8',
    starterCode: `fun main() {
    println("🎯 Kotlin Modern Android & Backend")
    val items = listOf("Compose", "Coroutines", "Flow")
    for (item in items) {
        println("- $item")
    }
}
`,
  },
  swift: {
    key: 'swift',
    name: 'Swift',
    aliases: [],
    judge0Id: 83, // Swift (5.2.3)
    file: 'main.swift',
    badgeColor: 'orange',
    version: 'Swift 5.3',
    starterCode: `import Foundation

print("🍎 Swift Apple Platforms & Server")
let greeting = "Hello from Swift on Shaivika LMS!"
print(greeting)
`,
  },
  dart: {
    key: 'dart',
    name: 'Dart',
    aliases: [],
    judge0Id: 90, // Dart (2.19.2)
    file: 'main.dart',
    badgeColor: 'teal',
    version: 'Dart 2.19',
    starterCode: `void main() {
  print("🎯 Dart & Flutter Engine");
  final list = [10, 20, 30, 40];
  print("Items count: \${list.length}");
}
`,
  },
  sql: {
    key: 'sql',
    name: 'SQL (SQLite)',
    aliases: ['sqlite', 'sqlite3'],
    judge0Id: 82, // SQL (SQLite 3.27.2)
    file: 'query.sql',
    badgeColor: 'emerald',
    version: 'SQLite 3.36',
    starterCode: `CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, course TEXT);
INSERT INTO students (name, course) VALUES ('Bhanu Prakash', 'Full Stack AI'), ('Pooja', 'Cloud DevOps');
SELECT * FROM students;
`,
  },
  scala: {
    key: 'scala',
    name: 'Scala',
    aliases: ['sc'],
    judge0Id: 81,
    file: 'Main.scala',
    badgeColor: 'rose',
    version: 'Scala 2.13',
    starterCode: `object Main extends App {\n  println("Hello from Scala!")\n}\n`,
  },
  perl: {
    key: 'perl',
    name: 'Perl',
    aliases: ['pl'],
    judge0Id: 85,
    file: 'main.pl',
    badgeColor: 'indigo',
    version: 'Perl 5.28',
    starterCode: `use strict;\nuse warnings;\nprint "Hello from Perl!\\n";\n`,
  },
  lua: {
    key: 'lua',
    name: 'Lua',
    aliases: [],
    judge0Id: 64,
    file: 'main.lua',
    badgeColor: 'blue',
    version: 'Lua 5.3',
    starterCode: `print("Hello from Lua!")\n`,
  },
  r: {
    key: 'r',
    name: 'R',
    aliases: ['rlang'],
    judge0Id: 80,
    file: 'main.r',
    badgeColor: 'sky',
    version: 'R 4.0',
    starterCode: `cat("Hello from R!\\n")\n`,
  },
  haskell: {
    key: 'haskell',
    name: 'Haskell',
    aliases: ['hs'],
    judge0Id: 61,
    file: 'main.hs',
    badgeColor: 'purple',
    version: 'GHC 8.8',
    starterCode: `main :: IO ()\nmain = putStrLn "Hello from Haskell!"\n`,
  },
  elixir: {
    key: 'elixir',
    name: 'Elixir',
    aliases: ['ex'],
    judge0Id: 57,
    file: 'main.ex',
    badgeColor: 'violet',
    version: 'Elixir 1.9',
    starterCode: `IO.puts("Hello from Elixir!")\n`,
  },
  clojure: {
    key: 'clojure',
    name: 'Clojure',
    aliases: ['clj'],
    judge0Id: 86,
    file: 'main.clj',
    badgeColor: 'emerald',
    version: 'Clojure 1.10',
    starterCode: `(println "Hello from Clojure!")\n`,
  },
  groovy: {
    key: 'groovy',
    name: 'Groovy',
    aliases: ['gvy'],
    judge0Id: 88,
    file: 'main.groovy',
    badgeColor: 'cyan',
    version: 'Groovy 3.0',
    starterCode: `println "Hello from Groovy!"\n`,
  },
  ocaml: {
    key: 'ocaml',
    name: 'OCaml',
    aliases: ['ml'],
    judge0Id: 65,
    file: 'main.ml',
    badgeColor: 'amber',
    version: 'OCaml 4.09',
    starterCode: `print_endline "Hello from OCaml!";;\n`,
  },
  pascal: {
    key: 'pascal',
    name: 'Pascal',
    aliases: ['pas'],
    judge0Id: 67,
    file: 'main.pas',
    badgeColor: 'slate',
    version: 'FPC 3.0',
    starterCode: `program Hello;\nbegin\n  writeln('Hello from Pascal!');\nend.\n`,
  },
  fortran: {
    key: 'fortran',
    name: 'Fortran',
    aliases: ['f90'],
    judge0Id: 59,
    file: 'main.f90',
    badgeColor: 'indigo',
    version: 'GFortran 9.2',
    starterCode: `program hello\n  print *, "Hello from Fortran!"\nend program hello\n`,
  },
  assembly: {
    key: 'assembly',
    name: 'Assembly (NASM)',
    aliases: ['asm', 'nasm'],
    judge0Id: 45,
    file: 'main.asm',
    badgeColor: 'zinc',
    version: 'NASM 2.14',
    starterCode: `section .data\n  msg db 'Hello NASM!', 10\n`,
  },
  html: {
    key: 'html',
    name: 'HTML5',
    aliases: ['htm'],
    judge0Id: 0,
    file: 'index.html',
    badgeColor: 'orange',
    version: 'HTML5',
    starterCode: `<div style="font-family: Inter, sans-serif; padding: 24px;">
  <h1 style="color: #0284c7;">Hello KaizenQ!</h1>
  <p>Edit this HTML and see your live preview update automatically.</p>
</div>`,
  },
  css: {
    key: 'css',
    name: 'CSS3',
    aliases: [],
    judge0Id: 0,
    file: 'styles.css',
    badgeColor: 'blue',
    version: 'CSS3',
    starterCode: `body {
  font-family: Inter, sans-serif;
  background: linear-gradient(135deg, #0284c7, #38bdf8);
  color: white;
  padding: 24px;
}`,
  },
  react: {
    key: 'react',
    name: 'React.js',
    aliases: ['jsx', 'reactjs'],
    judge0Id: 0,
    file: 'App.jsx',
    badgeColor: 'cyan',
    version: 'React 18',
    starterCode: `function App() {
  const [count, setCount] = React.useState(0);
  return (
    <div style={{ fontFamily: 'Inter, sans-serif', padding: 20 }}>
      <h2 style={{ color: '#0284c7' }}>KaizenQ React Live</h2>
      <button onClick={() => setCount(count + 1)}>Count: {count}</button>
    </div>
  );
}`,
  },
};

/**
 * Intelligent Language Detector
 * Analyzes code syntax, headers, function declarations, imports, and idioms.
 */
export function detectLanguage(code: string): DetectedLanguage {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      languageKey: 'python',
      name: 'Python',
      badgeColor: 'sky',
      file: 'main.py',
      confidence: 0,
    };
  }

  const scores: Record<string, number> = {
    c: 0,
    cpp: 0,
    java: 0,
    python: 0,
    javascript: 0,
    typescript: 0,
    go: 0,
    rust: 0,
    csharp: 0,
    php: 0,
    ruby: 0,
    bash: 0,
    kotlin: 0,
    swift: 0,
    dart: 0,
    sql: 0,
    scala: 0,
    perl: 0,
    lua: 0,
    r: 0,
    haskell: 0,
    elixir: 0,
    clojure: 0,
    groovy: 0,
    ocaml: 0,
    pascal: 0,
    fortran: 0,
    assembly: 0,
    html: 0,
    css: 0,
    react: 0,
  };

  // 1. Specific High-Confidence Shebangs & Headers
  if (trimmed.startsWith('#!/bin/bash') || trimmed.startsWith('#!/bin/sh')) scores.bash += 100;
  if (trimmed.startsWith('<?php')) scores.php += 100;
  if (/<!DOCTYPE\s+html|<html\b|<head\b|<body\b|<h[1-6]\b|<div\b|<p\b|<button\b/i.test(code) && !/function\s+\w+\s*\(|const\s+\w+\s*=|return\s*\(/i.test(code)) {
    scores.html += 75;
  }
  if (/^\s*[\w.*#:\[\]\s,-]+\{\s*[\w-]+\s*:\s*[^;]+;/m.test(code) && !/\b(function|const|let|var|if|for|class|def)\b/.test(code)) {
    scores.css += 80;
  }
  if (/React\.useState|useState\(|useEffect\(|ReactDOM\.createRoot|<\w+[^>]*>.*<\/\w+>/s.test(code) && /(function\s+[A-Z]\w*|const\s+[A-Z]\w*\s*=|import\s+React)/.test(code)) {
    scores.react += 90;
  }

  // 2. C vs C++ Indicators
  if (/#include\s*<iostream>/i.test(code)) scores.cpp += 60;
  if (/#include\s*<vector>/i.test(code)) scores.cpp += 50;
  if (/#include\s*<algorithm>/i.test(code)) scores.cpp += 50;
  if (/#include\s*<string>/i.test(code)) scores.cpp += 30;
  if (/std::cout|std::cin|std::endl|cout\s*<<|cin\s*>>/i.test(code)) scores.cpp += 60;
  if (/using\s+namespace\s+std\s*;/i.test(code)) scores.cpp += 60;
  if (/template\s*<\s*(typename|class)/i.test(code)) scores.cpp += 45;
  if (/\bnullptr\b/.test(code)) scores.cpp += 25;

  if (/#include\s*<stdio\.h>/i.test(code)) scores.c += 50;
  if (/#include\s*<stdlib\.h>/i.test(code)) scores.c += 30;
  if (/#include\s*<string\.h>/i.test(code)) scores.c += 30;
  if (/printf\s*\(|scanf\s*\(/i.test(code)) scores.c += 40;
  if (/malloc\s*\(|free\s*\(|calloc\s*\(/i.test(code)) scores.c += 35;
  if (/int\s+main\s*\(\s*(void)?\s*\)/i.test(code) && !/#include\s*<iostream>/.test(code)) scores.c += 25;

  // 3. Java Indicators
  if (/public\s+class\s+\w+/i.test(code)) scores.java += 60;
  if (/public\s+static\s+void\s+main\s*\(\s*String/i.test(code)) scores.java += 80;
  if (/System\.(out|err)\.print/i.test(code)) scores.java += 70;
  if (/import\s+java\./i.test(code)) scores.java += 60;
  if (/new\s+Scanner\s*\(\s*System\.in\s*\)/i.test(code)) scores.java += 50;
  if (/ArrayList\s*<|HashMap\s*</i.test(code)) scores.java += 25;

  // 4. Python Indicators
  if (/^\s*def\s+\w+\s*\(.*?\)\s*:/m.test(code)) scores.python += 50;
  if (/if\s+__name__\s*==\s*['"]__main__['"]\s*:/i.test(code)) scores.python += 80;
  if (/print\s*\(.*?\)/m.test(code) && !/[;{}]/.test(code)) scores.python += 35;
  if (/from\s+\w+\s+import\s+/m.test(code)) scores.python += 45;
  if (/import\s+(sys|os|math|numpy|pandas|random|time)\b/i.test(code)) scores.python += 40;
  if (/elif\s+.*?:/m.test(code)) scores.python += 45;
  if (/\b(None|True|False)\b/.test(code) && !/[;]/.test(code)) scores.python += 20;

  // 5. Go Indicators
  if (/package\s+main\b/i.test(code)) scores.go += 80;
  if (/func\s+main\s*\(\s*\)/i.test(code)) scores.go += 70;
  if (/fmt\.(Println|Printf|Print)/i.test(code)) scores.go += 70;
  if (/import\s*\(\s*"fmt"/i.test(code) || /import\s+"fmt"/i.test(code)) scores.go += 60;
  if (/:=/m.test(code)) scores.go += 30;

  // 6. Rust Indicators
  if (/fn\s+main\s*\(\s*\)/i.test(code)) scores.rust += 70;
  if (/println!\s*\(|print!\s*\(|eprintln!\s*\(/i.test(code)) scores.rust += 70;
  if (/let\s+mut\s+\w+/i.test(code)) scores.rust += 50;
  if (/use\s+std::/i.test(code)) scores.rust += 45;

  // 7. C# Indicators
  if (/using\s+System\s*;/i.test(code)) scores.csharp += 70;
  if (/Console\.(WriteLine|Write|ReadLine)/i.test(code)) scores.csharp += 70;
  if (/namespace\s+[\w.]+/i.test(code)) scores.csharp += 30;

  // 8. TypeScript vs JavaScript
  if (/interface\s+\w+\s*\{/i.test(code)) scores.typescript += 60;
  if (/type\s+\w+\s*=\s*/i.test(code)) scores.typescript += 50;
  if (/:\s*(string|number|boolean|any|void|unknown|never)\b/i.test(code)) scores.typescript += 45;
  if (/as\s+const\b/i.test(code)) scores.typescript += 35;

  if (/console\.(log|warn|error|info)\s*\(/i.test(code)) {
    scores.javascript += 30;
    scores.typescript += 20;
  }
  if (/\b(const|let|var)\s+\w+\s*=/i.test(code)) {
    scores.javascript += 25;
    scores.typescript += 20;
  }
  if (/function\s+\w+\s*\(.*?\)\s*\{/i.test(code)) {
    scores.javascript += 25;
    scores.typescript += 20;
  }
  if (/=>\s*\{/i.test(code) || /export\s+default/i.test(code)) {
    scores.javascript += 20;
    scores.typescript += 20;
  }

  // 9. PHP Indicators
  if (/\$\w+\s*=/m.test(code) && !/\$\(/.test(code)) scores.php += 35;
  if (/echo\s+["'].*?["'];/i.test(code)) scores.php += 35;

  // 10. Ruby Indicators
  if (/puts\s+["'].*?["']/i.test(code) && !/;/m.test(code)) scores.ruby += 35;
  if (/def\s+\w+.*?end\b/s.test(code) && !/:\s*$/m.test(code)) scores.ruby += 40;

  // 11. Bash Indicators
  if (/echo\s+["'].*?["']/i.test(code) && /\b(fi|done|esac)\b/m.test(code)) scores.bash += 50;

  // 12. Kotlin Indicators
  if (/fun\s+main\s*\(.*?\)/i.test(code)) scores.kotlin += 60;
  if (/val\s+\w+\s*[:=]/i.test(code)) scores.kotlin += 25;

  // 13. Swift Indicators
  if (/import\s+Foundation\b/i.test(code) || /import\s+UIKit\b/i.test(code)) scores.swift += 70;
  if (/guard\s+let\s+/i.test(code)) scores.swift += 40;

  // 14. Dart Indicators
  if (/void\s+main\s*\(\s*\)\s*\{/i.test(code) && !scores.c && !scores.cpp && !scores.java) scores.dart += 45;
  if (/Widget\s+build\s*\(/i.test(code)) scores.dart += 60;

  // 15. SQL Indicators
  if (/SELECT\s+.*?\s+FROM\s+/i.test(code) || /CREATE\s+TABLE\s+/i.test(code) || /INSERT\s+INTO\s+/i.test(code)) {
    scores.sql += 75;
  }

  // 16. Additional Languages (Scala, Perl, Lua, R, Haskell, Elixir, Clojure, Groovy, OCaml, Pascal, Fortran, Assembly)
  if (/object\s+\w+\s+extends\s+App\b/.test(code) || /\bprintln\s*\(/.test(code) && /\bval\s+\w+\b/.test(code) && !/\bfun\s+main\b/.test(code)) {
    scores.scala += 65;
  }
  if (/use\s+strict\s*;/.test(code) || /use\s+warnings\s*;/.test(code)) scores.perl += 70;
  if (/\blocal\s+\w+\s*=/.test(code) || /\bthen\b[\s\S]*\bend\b/.test(code)) scores.lua += 45;
  if (/\bcat\s*\(.*?\)/.test(code) || /<-\s*c\s*\(/.test(code)) scores.r += 55;
  if (/::\s*IO\s*\(\)/.test(code) || /\bputStrLn\b/.test(code)) scores.haskell += 75;
  if (/\bIO\.puts\b/.test(code) || /\bdefmodule\b/.test(code)) scores.elixir += 75;
  if (/^\s*\(\s*(println|defn|ns)\b/m.test(code)) scores.clojure += 70;
  if (/\bprint_endline\b/.test(code) || /;;\s*$/m.test(code)) scores.ocaml += 65;
  if (/\bprogram\s+\w+\s*;[\s\S]*\bbegin\b[\s\S]*\bend\./i.test(code)) scores.pascal += 75;
  if (/\bend\s+program\b/i.test(code) || /\bprint\s*\*,/i.test(code)) scores.fortran += 75;
  if (/\bsection\s+\.(data|text|bss)\b/i.test(code) || /\bglobal\s+_start\b/i.test(code)) scores.assembly += 85;
  if (/\bprintln\s+["']/.test(code) && !/;\s*$/m.test(code) && !scores.scala && !scores.kotlin) scores.groovy += 45;

  // Find winner
  let bestLang = 'python';
  let highestScore = 0;

  for (const [lang, score] of Object.entries(scores)) {
    if (score > highestScore) {
      highestScore = score;
      bestLang = lang;
    }
  }

  // Special tie breakers: if C++ score is close to C, C++ wins if any C++ tokens exist
  if (bestLang === 'c' && scores.cpp > 0) {
    if (scores.cpp >= scores.c - 10) {
      bestLang = 'cpp';
    }
  }

  // If TypeScript has specific types, favor TypeScript over JavaScript
  if (bestLang === 'javascript' && scores.typescript > scores.javascript) {
    bestLang = 'typescript';
  }

  const config = SUPPORTED_LANGUAGES[bestLang] || SUPPORTED_LANGUAGES.python;
  return {
    languageKey: config.key,
    name: config.name,
    badgeColor: config.badgeColor,
    file: config.file,
    confidence: Math.min(100, Math.max(10, highestScore)),
  };
}

const BROWSER_LANGUAGES = new Set(['python', 'javascript', 'typescript', 'sql']);

/** True when the language runs on the student's own device, without a server. */
export const runsInBrowser = (langKey: string): boolean => BROWSER_LANGUAGES.has(langKey);

/** True when "running" the language means drawing a web page preview. */
export const isPreviewLanguage = (langKey: string): boolean =>
  langKey === 'html' || langKey === 'css' || langKey === 'react';

function buildPreview(langKey: string, sourceCode: string): string {
  if (langKey === 'html') return sourceCode;
  if (langKey === 'css') {
    return `<!DOCTYPE html><html><head><style>${sourceCode}</style></head><body><div class="preview-card"><h1>KaizenQ CSS Preview</h1><p>Your CSS rules are applied live to this preview container.</p><button>Sample Button</button></div></body></html>`;
  }
  const cleanedReact = sourceCode
      .replace(/^\s*import\s+.*?;\s*$/gm, '')
      .replace(/export\s+default\s+/g, '');
    const reactDoc = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body style="margin:0;padding:12px;font-family:Inter,system-ui,sans-serif;">
  <div id="root"></div>
  <script type="text/babel">
    const { useState, useEffect, useMemo, useRef, useCallback } = React;
    ${cleanedReact}
    const rootEl = document.getElementById('root');
    if (typeof App !== 'undefined') {
      ReactDOM.createRoot(rootEl).render(<App />);
    }
  </script>
</body>
</html>`;
  return reactDoc;
}

const localResult = (partial: Partial<CompilationResult>): CompilationResult => ({
  success: true,
  stdout: '',
  stderr: null,
  compileOutput: null,
  executionTimeMs: 0,
  engine: 'local',
  ...partial,
});

/** Turns TypeScript into JavaScript, or returns the syntax errors. */
async function compileTypeScript(source: string): Promise<{ code: string; error: string | null }> {
  const { default: ts } = await import('typescript');
  const out = ts.transpileModule(source, {
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const errors = (out.diagnostics || []).map((d) => {
    const text = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    if (!d.file || d.start === undefined) return text;
    return `index.ts line ${d.file.getLineAndCharacterOfPosition(d.start).line + 1}: ${text}`;
  });
  return { code: out.outputText, error: errors.length ? errors.join('\n') : null };
}

/**
 * Runs code and returns what it printed. Rejects with an AbortError when
 * `signal` is aborted; every other failure is reported in the result.
 */
export async function compileAndExecute(
  sourceCode: string,
  targetLangKey: string,
  stdin = '',
  signal?: AbortSignal,
  onStatus?: (text: string) => void
): Promise<CompilationResult> {
  if (!sourceCode.trim()) {
    return localResult({ success: false, stderr: 'There is no code to run yet.' });
  }
  const config = SUPPORTED_LANGUAGES[targetLangKey] || SUPPORTED_LANGUAGES.python;

  if (isPreviewLanguage(config.key)) {
    return localResult({
      stdout: 'Preview updated.',
      executionTimeMs: 1,
      previewHtml: buildPreview(config.key, sourceCode),
    });
  }

  if (runsInBrowser(config.key)) {
    try {
      let code = sourceCode;
      if (config.key === 'typescript') {
        const compiled = await compileTypeScript(sourceCode);
        if (compiled.error) return localResult({ success: false, compileOutput: compiled.error });
        code = compiled.code;
      }
      const run =
        config.key === 'sql'
          ? await runSql(code)
          : await runInBrowser(
              config.key === 'python' ? 'python' : 'javascript',
              code,
              stdin,
              signal,
              onStatus
            );
      return localResult({
        success: !run.error,
        stdout: run.stdout,
        stderr: run.error,
        executionTimeMs: Math.max(1, Math.round(run.timeMs)),
      });
    } catch (err) {
      if (!(err instanceof RunnerUnavailableError)) throw err;
      console.warn('[compiler] Browser runtime unavailable, using the online compiler', err);
    }
  }

  onStatus?.(`Compiling ${config.name} online`);
  return runInCloud(sourceCode, config, stdin, signal);
}
