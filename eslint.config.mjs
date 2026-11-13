import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const heroiconsOnly = {
  name: "lucide-react",
  message: "Use Heroicons (@heroicons/react) instead.",
};

// firebase-admin's Firestore client generates code at runtime, which
// Cloudflare Workers forbid. Server code uses the REST clients in lib/firebase.
const firebaseAdminOnWorkers = {
  group: ["firebase-admin", "firebase-admin/*"],
  message:
    "firebase-admin doesn't run on Cloudflare Workers. Use getAdminFirestore / getAdminAuth from @/lib/firebase/admin.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "import/no-default-export": "error",
      "no-restricted-imports": [
        "error",
        { paths: [heroiconsOnly], patterns: [firebaseAdminOnWorkers] },
      ],
      "react/function-component-definition": [
        "error",
        {
          namedComponents: "arrow-function",
          unnamedComponents: "arrow-function",
        },
      ],
    },
  },
  {
    // Playwright seeds the emulators from Node, where firebase-admin is fine.
    files: ["tests/e2e/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { paths: [heroiconsOnly] }],
    },
  },
  {
    // shadcn/ui primitives keep their generated form so `shadcn add` updates
    // stay a clean diff. Our own components use const arrows.
    files: ["components/ui/**/*.tsx"],
    rules: { "react/function-component-definition": "off" },
  },
  {
    // Next.js route files and tool configs must use default exports.
    files: [
      "app/**/{page,layout,loading,error,not-found,template,default,global-error}.tsx",
      "app/**/{icon,apple-icon,opengraph-image,twitter-image}.tsx",
      "app/{sitemap,robots,manifest}.ts",
      "*.config.{ts,mts,mjs}",
    ],
    rules: { "import/no-default-export": "off" },
  },
  {
    // Components stay presentational: data access goes through lib/services.
    files: ["components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [heroiconsOnly],
          patterns: [
            {
              group: [
                "@/lib/repositories/*",
                "@/lib/firebase/*",
                "firebase",
                "firebase/*",
                "firebase-admin",
                "firebase-admin/*",
              ],
              message:
                "Components must not touch repositories or SDKs. Call a service from a route or server action instead.",
            },
            {
              // Anchored, unlike a gitignore-style "stripe" entry, which would
              // match any "stripe" folder. Stripe.js runs in the browser by
              // design, so its loader is the one module components may import.
              regex: "^(stripe(/|$)|@/lib/stripe/(?!browser$))",
              message:
                "Components must not touch repositories or SDKs. Call a service from a route or server action instead.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
