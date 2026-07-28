# Package and Installation Boundary

## Objective

Turn the stable source attach command into a deterministic local package archive that can be installed and executed outside the repository.

The installed command must preserve the existing command grammar, child process behavior, output contract, exit ownership, signal handling, lease cleanup, publication projection, and recovery behavior.

This task establishes build layout, executable packaging, package visibility, archive contents, installed-process acceptance, and remote validation. It does not perform registry publication or full release dogfood.

## Package Boundary

Retain private package protection in this task. The package archive is for installation acceptance and must not be published to a registry.

Treat the installed np executable as the only supported public product surface in this task.

Configure package exports so package-root imports and undeclared subpath imports are rejected. Do not expose:

- internal attach startup;
- Supervisor implementation;
- session or lease implementation;
- publication stores or writers;
- sealed publication helpers;
- platform operations;
- startup test boundaries;
- test fixtures;
- runtime authority objects.

Package metadata may be exposed only when required by standard tooling. Do not create a broad programmatic SDK or declare existing internal source barrels to be public contracts.

Installed deep-import tests must prove that representative internal package specifiers fail with the standard package-path-not-exported behavior.

## Build Layout

Add one dedicated product build configuration.

Required properties:

1. Compile only product TypeScript under src.
2. Do not compile tests, fixtures, benchmarks, or development scripts into the package output.
3. Emit native Node ESM JavaScript that does not depend on tsx, Vitest, TypeScript, or another development-only runtime.
4. Keep a predictable output tree under dist.
5. Clean stale build output before compiling.
6. Do not copy source TypeScript into the archive.
7. Do not create a second implementation of stable attach.
8. Preserve module-relative access to package metadata and required profile resources after compilation.
9. Do not assume that the invocation working directory is the package directory.
10. Avoid source maps unless an existing requirement makes them necessary.

Prefer a dedicated tsconfig.build.json with src as the product source root when that preserves a clean output layout.

## Executable

Provide one thin executable entry under the existing product source structure.

The executable must:

- use an appropriate Node shebang;
- delegate to the existing stable command implementation;
- pass process arguments, working directory, stdin, stdout, and stderr without reinterpretation;
- assign the returned process status exactly once;
- contain no attach, signal, child lifecycle, publication, or recovery logic;
- compile to the package bin target;
- work through node_modules/.bin/np after local archive installation.

Preserve the existing source-level entry for development and tests.

Support after installation:

- np --help
- np --version
- np attach --help
- np attach --manifest path -- child-command child-arguments
- np attach -- child-command child-arguments
- the existing json mode

The installed version command must read the package metadata belonging to the installed archive, not repository state or a duplicated literal.

## Required Resources

Inspect the existing profile resource resolution and include exactly the runtime resources required by stable attach.

The installed command must resolve those resources from the installed package regardless of:

- invocation working directory;
- package installation directory;
- spaces in paths;
- Unicode in paths;
- execution through the generated bin link.

Do not duplicate profile definitions into generated source modules. Keep one authoritative resource tree and include it through the package contents allowlist.

Fail clearly if required package resources are absent or invalid.

## Package Metadata and Scripts

Add the minimum package metadata needed for deterministic local installation:

- bin mapping for np;
- files allowlist;
- supported Node engine range based on the runtime currently tested by the project;
- build script;
- clean build script;
- package acceptance script;
- a prepack step limited to deterministic product build preparation.

Do not add runtime dependencies unless compiled product code genuinely requires them.

Do not remove private package protection, change the package name, or add registry publication configuration.

The files allowlist should include only:

- compiled product output;
- required profile resources;
- package metadata;
- README;
- the existing license file when present;
- other files proven necessary for installed execution.

Compiled internal modules required by the executable may remain in the archive, but they must be unreachable through package exports. Source tests and development artifacts must not be included.

## Archive Inspection

Create one deterministic archive inspection capability using npm pack with JSON output and a temporary destination outside the repository.

Verify that the archive:

- contains the installed executable target;
- contains package metadata;
- contains every required profile resource;
- contains no test tree;
- contains no process fixture;
- contains no benchmark tree;
- contains no TypeScript source;
- contains no temporary log, coverage, cache, local environment, or editor file;
- contains no generated package archive from an earlier run;
- contains no development planning material;
- has no unexpected top-level content;
- can be extracted without path traversal or duplicate path ambiguity.

Use an explicit allowlist or similarly strict inspection. Do not rely only on npm ignore defaults.

Package acceptance must not leave an archive, extracted package, temporary installation, generated metadata change, or tracked-file modification in the repository.

## Installed Acceptance

Add a focused installed-package acceptance runner.

The runner must:

1. build the product;
2. create the archive in a temporary directory;
3. inspect its contents;
4. create a separate empty consumer directory;
5. install the local archive without network-dependent behavior;
6. invoke the generated node_modules/.bin/np command;
7. clean all temporary resources on success and failure.

Run installed commands from directories outside both the repository and installed package.

Cover at least:

- help;
- attach help;
- package metadata version;
- explicit manifest;
- exact default manifest;
- relative and absolute manifest paths;
- working directories containing spaces;
- working directories containing Unicode;
- exact child argv preservation, including empty and option-looking arguments;
- child stdout and stderr separation;
- valid newline-delimited JSON output;
- normal child exit;
- nonzero child exit propagation;
- child signal exit;
- SIGINT, SIGTERM, and SIGHUP settlement;
- no stale session lease after every terminal path;
- invalid invocation;
- invalid workspace rejection before lease acquisition;
- missing required resource failure;
- representative forbidden package imports;
- absence of development-only runtime dependencies;
- absence of production FileHandle deprecation warnings.

Use bounded deadlines and wait for every child process close event before deleting temporary directories.

Do not reproduce the full source-level stable attach test suite. Test only the installed boundary and reuse narrow existing fixture support where it is appropriate.

## Installed Publication Acceptance

Use existing repository test support only to prepare durable state outside the installed package.

The command under test must always be the installed np executable and must not import repository source or package internals.

Cover:

- installed status output;
- installed proof publication through the stable JSON envelope;
- fresh installed-process publication recovery from a recognized durability state;
- exact proof authority projection;
- durable mutation reporting;
- operator guidance;
- session lease removal after completion.

Do not package test fixtures or add production setup commands solely for acceptance.

## Remote Validation

Extend the existing continuous integration workflow rather than adding a duplicate workflow.

Keep the current typecheck, test, and benchmark checks. Add:

- product build;
- archive inspection;
- installed-package acceptance;
- forbidden package import acceptance;
- a final tracked working-tree cleanliness check.

Use the currently supported Linux and Node environment. Do not add an operating-system matrix in this task.

The package checks must use the same scripts developers run locally.

## Documentation

Update existing user and Supervisor documentation with:

- local product build;
- local package archive creation;
- temporary local installation;
- installed np invocation;
- executable-only public surface;
- package export restrictions;
- supported Node and operating-system scope;
- required runtime resources;
- distinction between source execution and installed execution.

Do not claim registry availability, general release readiness, additional platform support, or completed release dogfood.

## Scope Control

Do not implement:

- registry publication;
- removal of private package protection;
- release dogfood;
- database storage;
- a programmatic package SDK;
- new attach commands;
- new stable output events;
- new exit statuses;
- publication or recovery redesign;
- additional platform backends;
- complete crash or concurrency testing;
- broad timing changes;
- dependency bundling unless installed acceptance proves it necessary.

If installed acceptance exposes a product-layout defect, fix it narrowly and add a focused regression.

## Validation

Run:

- npm run typecheck
- npm test
- npm run build
- npm run test:package
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Also inspect:

- npm pack JSON output;
- archive file modes and contents;
- installed executable shebang and behavior;
- forbidden package imports;
- installed process cleanup;
- deprecation tracing;
- final git status.

Review the final diff for:

- tests or TypeScript source entering the archive;
- installed execution depending on repository layout;
- installed execution depending on tsx or development dependencies;
- package metadata or profile resources resolving to dist incorrectly;
- internal package subpaths becoming importable;
- duplicated stable attach process setup;
- archive generation mutating the repository;
- unreaped installed test processes;
- release or registry work entering the change.
