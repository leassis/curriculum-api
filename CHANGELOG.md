# Changelog

## [0.14.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.13.0...curriculum-api-v0.14.0) (2026-12-23)


### Features

* **admin:** confirm logout with htmx dialog ([61b422b](https://github.com/leassis/curriculum-api/commit/61b422befe12ec6853eb5e4fc8d61cf4f21970ac))
* **admin:** stack status date and use score ring in resumes list ([e4f47ac](https://github.com/leassis/curriculum-api/commit/e4f47ac47f096c711808ad2b8cf34d12864cb994))
* **admin:** use icon actions and share copy/scroll handlers ([0ebb5ff](https://github.com/leassis/curriculum-api/commit/0ebb5ff4f11693b69c310ad4243eda3558df847b))
* **mcp:** multiple labelled tokens with usage (S1, criteria 1-10) ([6849cc6](https://github.com/leassis/curriculum-api/commit/6849cc663383dc6a3d53713fe9fd8cae1fade48c))
* **mcp:** per-token revoke and history (S2, criteria 11-18) ([1437e41](https://github.com/leassis/curriculum-api/commit/1437e41781e7533677af0b5cecbc56c24fcba914))
* **tx:** add service-layer TransactionRunner foundation (S1) ([9c4fa47](https://github.com/leassis/curriculum-api/commit/9c4fa4748ea45a0365795ca45375640c8e3c990c))
* **tx:** move ApplicationService tx to service layer (S4, criteria 1-6) ([20c6012](https://github.com/leassis/curriculum-api/commit/20c6012dcc195820c5ba00f192b5744c842e7d50))
* **tx:** move CareerService tx to service layer (S2, criteria 1-3) ([62d3b8c](https://github.com/leassis/curriculum-api/commit/62d3b8ccabe7efb0640d7d9c55b964622d84346e))
* **tx:** move ResumeService tx to service layer (S3, criteria 1-4) ([fe961ec](https://github.com/leassis/curriculum-api/commit/fe961ec3bacd7b1af6f171c7a50f9055e6e37796))

## [0.13.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.12.0...curriculum-api-v0.13.0) (2026-12-22)


### Features

* **admin:** configure timezone and format all admin dates (S4, criteria 22-28) ([2fe4565](https://github.com/leassis/curriculum-api/commit/2fe4565cf12700334f2f6bff1f8d2034f9085bc3))
* **applications:** edit and delete timeline entries (S2, criteria 11-14) ([757c39b](https://github.com/leassis/curriculum-api/commit/757c39beef6ed6af1f7171816501744f743066ea))
* **applications:** record updates and show current status (S1, criteria 2-10) ([55c9238](https://github.com/leassis/curriculum-api/commit/55c9238310ea6e9c121483c79650e2cbe6b97f5e))
* **applications:** render timeline events before the add-update form ([de6ec67](https://github.com/leassis/curriculum-api/commit/de6ec675e71d352161245b40a9ca83b5a0e9d190))
* **db:** add application statuses and updates tables (criterion 1) ([acd3c0a](https://github.com/leassis/curriculum-api/commit/acd3c0a525f98d601c3283d2e0dc7bcb9f0b87f9))
* **resumes:** move Application section into a tab after Job details ([822a2bd](https://github.com/leassis/curriculum-api/commit/822a2bd65d3f18aebc2b359afa725732410d0333))
* **settings:** manage application statuses (S3, criteria 15-21) ([40d260c](https://github.com/leassis/curriculum-api/commit/40d260cec42246a39e9c7013c9a4b1c8a29fc1c9))


### Bug Fixes

* **admin:** wrap long badge and tag text inside cards ([372490f](https://github.com/leassis/curriculum-api/commit/372490fe559fb53bc698c18b0e466a1c9f34b0fd))

## [0.12.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.11.1...curriculum-api-v0.12.0) (2026-12-21)


### Features

* **admin:** add password visibility toggle to login ([1a62811](https://github.com/leassis/curriculum-api/commit/1a62811ad9d16a247ae28700776f5f6c9f5d21ed))
* **services:** add read-only career library reader (S2, criteria 6-8) ([49e8657](https://github.com/leassis/curriculum-api/commit/49e8657cbd65e265f7301d04155cf38fa8629b0b))
* **services:** add read-only factory and profile (S1, criteria 1-5) ([157aaba](https://github.com/leassis/curriculum-api/commit/157aaba718b51f2bb4ed34fcd8e9a3a5f41a5798))
* **services:** add read-only resumes reader (S3, criteria 9-13) ([6a0fe5b](https://github.com/leassis/curriculum-api/commit/6a0fe5bb402b9ed9328f079029defa128f92ee3b))
* **settings:** set analysis and import budgets (S2, criteria 2-3, 6) ([1fb5ee3](https://github.com/leassis/curriculum-api/commit/1fb5ee396f7054ef087d880eef2162bc64e14b2f))
* **settings:** set the tailored resume token budget on Settings (S1, criterion 1) ([4ac5094](https://github.com/leassis/curriculum-api/commit/4ac50941a0181452c3b12bd965d6826598474911))


### Bug Fixes

* **llm:** refuse a structured reply cut by the output budget ([43247f6](https://github.com/leassis/curriculum-api/commit/43247f65d6a6bd399529e3f87cc3d1003a2e669b))
* **llm:** send no reasoning effort unless one is set ([cd143aa](https://github.com/leassis/curriculum-api/commit/cd143aa4637591db2e0c28164750f3824ad83bfb))

## [0.11.1](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.11.0...curriculum-api-v0.11.1) (2026-12-20)


### Bug Fixes

* **deps:** Bump the minor-and-patch group with 6 updates ([#45](https://github.com/leassis/curriculum-api/issues/45)) ([98e0ce7](https://github.com/leassis/curriculum-api/commit/98e0ce7ba1d75ba881b97ebb46019b94afbbde5a))

## [0.11.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.10.1...curriculum-api-v0.11.0) (2026-12-14)


### Features

* **admin:** move navigation to a top bar and adapt pages to phones ([1c9ad3f](https://github.com/leassis/curriculum-api/commit/1c9ad3f77f91dfd78525308f8ca7d1fa0e8469eb))
* **admin:** move the navigation to a top bar and adapt pages to phones ([#43](https://github.com/leassis/curriculum-api/issues/43)) ([1c9ad3f](https://github.com/leassis/curriculum-api/commit/1c9ad3f77f91dfd78525308f8ca7d1fa0e8469eb))

## [0.10.1](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.10.0...curriculum-api-v0.10.1) (2026-12-13)


### Bug Fixes

* **deps:** release the runtime dependency updates ([#41](https://github.com/leassis/curriculum-api/issues/41)) ([09fb64d](https://github.com/leassis/curriculum-api/commit/09fb64d84801820a209ff55ab6cfa6da562f5ac1))

## [0.10.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.9.0...curriculum-api-v0.10.0) (2026-12-13)


### Features

* **config:** add models.default for unset model areas ([6bcf0ce](https://github.com/leassis/curriculum-api/commit/6bcf0ce5626b0537c70f38a8484bba2a977146f2))

## [0.9.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.8.0...curriculum-api-v0.9.0) (2026-12-05)


### Features

* **admin:** add the MCP access page ([eaf4711](https://github.com/leassis/curriculum-api/commit/eaf47116a3daf9600aa8a380910fd2b705e967cd))
* **admin:** show the MCP setup snippets on every visit ([2dc2c60](https://github.com/leassis/curriculum-api/commit/2dc2c60178fb367fccf0558f6ef29cf04c61d8de))
* **db:** add the mcp_tokens table ([7154ff3](https://github.com/leassis/curriculum-api/commit/7154ff38bf186f8f5014b6126588f9697725d246))
* **mcp:** create and update tailored resumes over MCP ([82618a4](https://github.com/leassis/curriculum-api/commit/82618a4b77b1b17369933bee7a5218f3641e7502))
* **mcp:** generate, revoke and verify the MCP token ([a23351d](https://github.com/leassis/curriculum-api/commit/a23351da806b5952b339bc93295da7c5c9fb46e5))
* **mcp:** serve the career library over MCP ([7ab861a](https://github.com/leassis/curriculum-api/commit/7ab861ae4bdb60fdfb782d97c6478f4aaf9201a3))
* **mcp:** store the MCP token hash ([42c1030](https://github.com/leassis/curriculum-api/commit/42c1030246ab6bf3c07d0d7548226d2cff0bf432))
* **resumes:** create a resume from an agent's tailored document ([2490a65](https://github.com/leassis/curriculum-api/commit/2490a651380d960b4fd8c1d0d6dc7d96ee6951dc))
* **resumes:** update a resume from an agent ([2c8487d](https://github.com/leassis/curriculum-api/commit/2c8487d9df76ef5fd956e006927e7adcb19f1163))
* **tailor:** accept an agent's job analysis and confirmed facts ([b8944c3](https://github.com/leassis/curriculum-api/commit/b8944c394a0622edd9f4bfb0899f6a3abd7651f9))
* **tailor:** assemble an agent's tailored document under the tailor rules ([d6bbf0f](https://github.com/leassis/curriculum-api/commit/d6bbf0f360b67cc4d5cc543d1841edeb0ea6c229))


### Bug Fixes

* **mcp:** log tool calls the SDK rejects ([d78e7a3](https://github.com/leassis/curriculum-api/commit/d78e7a381066457fe7ea95ed9d2bfe23fbef1c83))
* **mcp:** redact personal data from every tool result ([4354149](https://github.com/leassis/curriculum-api/commit/435414983fda81fb413b43c9dc214c08a9d83d8f))

## [0.8.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.7.0...curriculum-api-v0.8.0) (2026-12-05)


### Features

* **admin:** analyze the job when a resume is created ([bb684d5](https://github.com/leassis/curriculum-api/commit/bb684d51b419ccac01bd53586feedfdf78e59531))
* **admin:** generate the resume from the clarifying answers ([4c708df](https://github.com/leassis/curriculum-api/commit/4c708dfe81b2ae6868c0076f5f3522da3d729698))
* **admin:** show keyword coverage on the resume cards ([8d56500](https://github.com/leassis/curriculum-api/commit/8d565003c4b349532b8faeef764f844163bcd463))
* **admin:** show the clarifying questions ([02a3931](https://github.com/leassis/curriculum-api/commit/02a39318777767ac96be93023ca629cd0fd089c3))
* **admin:** show the job analysis model on the settings page ([016cfce](https://github.com/leassis/curriculum-api/commit/016cfcef3570fbebe59c2505a0dd77082e6934c3))
* **admin:** show the job analysis panel ([535b709](https://github.com/leassis/curriculum-api/commit/535b709183fce52d22d9061a14c061faa82c52ef))
* **admin:** split the resume editor into tabs ([97c4511](https://github.com/leassis/curriculum-api/commit/97c4511c3507d743ac55607e731e4a360b0470af))
* **admin:** toast when a resume is generated ([e403b2e](https://github.com/leassis/curriculum-api/commit/e403b2e5c0e321d11fee1cf5a6ec3a2f30f0f6ba))
* **config:** accept an analyze model and temperature ([6ecf0b2](https://github.com/leassis/curriculum-api/commit/6ecf0b275e11d71394e632aba650ce5f75ec3e65))
* **db:** add job_analysis to tailored resumes ([2b18efb](https://github.com/leassis/curriculum-api/commit/2b18efb11c292ca4ba4c6c4eaaa8a5916feffc99))
* **examples:** read MODEL_ANALYZE and TEMPERATURE_ANALYZE ([ec0b9ac](https://github.com/leassis/curriculum-api/commit/ec0b9accb674cdf594261f7b0861049b79c841d8))
* **llm:** log the reasoning effort on failed and stopped calls ([d9e1109](https://github.com/leassis/curriculum-api/commit/d9e1109dbbe5a0fed011fa55103df6abb0992095))
* **settings:** add the analyze model area ([e8c3fa1](https://github.com/leassis/curriculum-api/commit/e8c3fa1680022289d74d350923808a93f38a847e))
* **tailor:** add the job analysis prompt ([ea19334](https://github.com/leassis/curriculum-api/commit/ea19334d8af53cf929aa4d8c82b694cf884e362d))
* **tailor:** add the job analysis schema and checks ([9a5ae2e](https://github.com/leassis/curriculum-api/commit/9a5ae2ed39fc81049e6a7d913c519a0b8e1e0a31))
* **tailor:** add the pipeline writing rules ([ac70426](https://github.com/leassis/curriculum-api/commit/ac7042666818391bdd7283d3aacc15a18bdec4d7))
* **tailor:** analyze a job description before writing ([bc0e6d3](https://github.com/leassis/curriculum-api/commit/bc0e6d355f935ea4bb348436fab58243a7779ab2))
* **tailor:** check answers into confirmed facts ([ef06fa1](https://github.com/leassis/curriculum-api/commit/ef06fa1eeaf7aa9c65d596f4bc5ec47442081157))
* **tailor:** compute keyword coverage ([94a8ff1](https://github.com/leassis/curriculum-api/commit/94a8ff1a05fd2e52750d2cd539e8062dedaf47c2))
* **tailor:** expose keyword coverage for the editor ([40dfb0f](https://github.com/leassis/curriculum-api/commit/40dfb0fbd858f263ce06c02c9163080fcc58e88c))
* **tailor:** render the job analysis block ([9620f65](https://github.com/leassis/curriculum-api/commit/9620f65515ff76b3ab5a9dc040dfeb2146801262))
* **tailor:** write the resume from the job analysis ([b1463db](https://github.com/leassis/curriculum-api/commit/b1463db6f16464e380d0df2b755ad8fc359f88f6))


### Bug Fixes

* **admin:** toast when resume generation fails ([6261774](https://github.com/leassis/curriculum-api/commit/6261774b41706cbcb8045d006c1fd76af7cc1478))
* **resumes:** redact the full name from the job description before writing ([6ed0e62](https://github.com/leassis/curriculum-api/commit/6ed0e62a491d178bb7eb31e22b6f487271a78ab2))
* **tailor:** accept bracketed and upper case evidence ids ([05b3415](https://github.com/leassis/curriculum-api/commit/05b3415a7152e3f76d1f9d4e0b31269d1a629f32))
* **tailor:** name library items instead of ids in the analysis text ([2ce0cf4](https://github.com/leassis/curriculum-api/commit/2ce0cf44ed0493c6b9cea34cff7ce91edf12f4d0))
* **tailor:** raise the writer and analysis output budgets ([55d4e25](https://github.com/leassis/curriculum-api/commit/55d4e25a7bd79eb97301bc1065a9d0229bc418aa))
* **tailor:** redact the full name from the job description before analysis ([315b25d](https://github.com/leassis/curriculum-api/commit/315b25d7f5216095a0bdf486c52305416dd8f774))

## [0.7.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.6.0...curriculum-api-v0.7.0) (2026-11-29)


### Features

* **admin:** edit the resume settings ([f9f464a](https://github.com/leassis/curriculum-api/commit/f9f464a671e1587a4f67396ecc29fa51ca08526f))
* **admin:** print button on the career library ([7e5a609](https://github.com/leassis/curriculum-api/commit/7e5a6098edc124193dfb43ebeb690516d6c9163c))
* **admin:** toggle early career on a resume role ([4d94796](https://github.com/leassis/curriculum-api/commit/4d947966542313970701b771da5b37a839934510))
* **print:** build the resume sections ([a84f15c](https://github.com/leassis/curriculum-api/commit/a84f15ceaf01b0df56774eb4c69caba86cd8f18f))
* **print:** left-aligned header with headline and contact line ([c38b661](https://github.com/leassis/curriculum-api/commit/c38b66196733a62cba8c80da2dd00465725e081c))
* **print:** measure the printed page count in the browser ([74ee7a7](https://github.com/leassis/curriculum-api/commit/74ee7a7618e7ae9a95cb5728db50957309c52f90))
* **print:** page count and note for the print view ([df14847](https://github.com/leassis/curriculum-api/commit/df14847f703f7e1f797fcd5676e8a298b6b9c4c1))
* **print:** page note slot in the print chrome ([fa07bb6](https://github.com/leassis/curriculum-api/commit/fa07bb6c172d0317d859cd205b35c626d6313f42))
* **print:** page target for resume prints ([269f8d5](https://github.com/leassis/curriculum-api/commit/269f8d5a01d839d5fafe953da408bb25a5c5c7ad))
* **print:** print early career and the short resume sections ([8f14e9e](https://github.com/leassis/curriculum-api/commit/8f14e9eb55655c713ddb46a297d5f914211a8893))
* **print:** restyle the print stylesheet after the reference CV ([5d398be](https://github.com/leassis/curriculum-api/commit/5d398be9b474bbcff4d9ada6bd0baea78c6a6c33))
* **print:** section and item layout after the reference CV ([5a4aab8](https://github.com/leassis/curriculum-api/commit/5a4aab80bd38bdf2d8eccc37429886c51eb0d8da))
* **print:** tell templates a resume from the profile ([e6de8fc](https://github.com/leassis/curriculum-api/commit/e6de8fc15fad121dea006699931301d25cb24a3c))
* **resumes:** add an Early Career section to resume markdown ([5d4d9ac](https://github.com/leassis/curriculum-api/commit/5d4d9ac4cb27d35123aade98cfd3e004b859be06))
* **resumes:** apply the early career layout when generating ([1820c08](https://github.com/leassis/curriculum-api/commit/1820c08a9ed133806f7ffe7ba5fb853baa387339))
* **resumes:** store the early career mark from the item form ([633d33a](https://github.com/leassis/curriculum-api/commit/633d33a0f0e5fa0559cdfc8fff0d8d5561155d2c))
* **settings:** add early career year and older role bullets ([ee7078b](https://github.com/leassis/curriculum-api/commit/ee7078b50df4353ab1402438d556493a376e36ec))
* **tailor:** allow an early career mark on resume items ([505e01d](https://github.com/leassis/curriculum-api/commit/505e01d8eb04601004b5f684b2c454f6e6b6c532))
* **tailor:** let rule 3 use the job's term for evidenced work ([af6f202](https://github.com/leassis/curriculum-api/commit/af6f202d373e8166e03a5449fa35d64f71015054))
* **tailor:** let the model regroup skills from the library ([8ec67db](https://github.com/leassis/curriculum-api/commit/8ec67db75858dae69a238e2c14753f60dd46b4d7))
* **tailor:** let the model return each item's stack order ([1dd0ef0](https://github.com/leassis/curriculum-api/commit/1dd0ef045cc73a850b4fdbd7b9c9559d1ee1dbb2))
* **tailor:** mark early career roles and note left-out courses ([c27f75b](https://github.com/leassis/curriculum-api/commit/c27f75b2b9539040cf01cdfb43fd9cab32cc2433))
* **tailor:** order each item's stack with the job's technologies first ([ead48d9](https://github.com/leassis/curriculum-api/commit/ead48d9ad28612ebbe6596c9574713aa1047f95c))
* **tailor:** pick early career roles and write the layout rules ([be52ea2](https://github.com/leassis/curriculum-api/commit/be52ea25d562fab8ce64a26870e4094fb22d8b4b))
* **tailor:** rewrite every kept bullet in the job's vocabulary ([3372923](https://github.com/leassis/curriculum-api/commit/3372923ef274a40ad654f25ee2b192fa17d82fed))
* **tailor:** stop restoring courses and skill groups ([b61da40](https://github.com/leassis/curriculum-api/commit/b61da40f56b5757eb3e9f779cd946ccd5c623263))
* **tailor:** write the resume in resume voice and tense ([1f3ec08](https://github.com/leassis/curriculum-api/commit/1f3ec08e09285cfa2e314b1968fab06f69e37b55))


### Bug Fixes

* **print:** close the verifier findings on the print template ([e6130a0](https://github.com/leassis/curriculum-api/commit/e6130a0b5f0b88bbb1f725b21c6ff1884330f14d))
* **print:** leave the course text out of the print ([049cb0d](https://github.com/leassis/curriculum-api/commit/049cb0dcdb8ae38bd99d594ebfe9b6db78d627bd))
* **print:** let a bullet list break across pages ([4426628](https://github.com/leassis/curriculum-api/commit/4426628ac1ee3ce124dabc46e9363f9a2b18d255))
* **print:** let the print pages load their inlined fonts ([931c7c0](https://github.com/leassis/curriculum-api/commit/931c7c0b120827702db09354d37ce77e5fca9337))
* **print:** load the fonts before counting pages ([c12f9fe](https://github.com/leassis/curriculum-api/commit/c12f9fec2c241684b12e8c60636f501ab5652f2a))
* **print:** print years only on early career and education lines ([be8f71d](https://github.com/leassis/curriculum-api/commit/be8f71dbad757d203a86ff7123362b887d5ad557))
* **seed:** regenerate seed.sql from the current default prompts ([86a6346](https://github.com/leassis/curriculum-api/commit/86a6346405388a634fb9178c975cac689e0fa359))
* **tailor:** ask the model to name omitted items by title ([04c91f8](https://github.com/leassis/curriculum-api/commit/04c91f8c1e0faf6a6dc567868de01fd87754d7ce))
* **tailor:** drop the bullet-order rule that brought copying back ([621ab0e](https://github.com/leassis/curriculum-api/commit/621ab0e2dc76aab58c53913e5ea2023c2680bf6a))
* **tailor:** forbid invented results and restated headings in the rewrite ([2eee3c9](https://github.com/leassis/curriculum-api/commit/2eee3c9151cd89c4d6c7d47803c540c4fd725f62))
* **tailor:** keep an item's text empty when the CV has none ([0165816](https://github.com/leassis/curriculum-api/commit/01658163e2c9b980d831225155b5149421addfd2))
* **tailor:** keep every CV stack occurrence when ordering ([54e8785](https://github.com/leassis/curriculum-api/commit/54e87859c0f8544d438ebb066b0fbf0532194bcf))
* **tailor:** keep the CV text when the model returns none ([886e6fb](https://github.com/leassis/curriculum-api/commit/886e6fbec3bf1925e67ea6dd25203c3b29c4dd31))
* **tailor:** limit rubric rule 3 renames to prose ([154949d](https://github.com/leassis/curriculum-api/commit/154949d7218293de72d0e81d3557d6253565ddef))
* **tailor:** never store more bullets than the CV item has ([c1aef64](https://github.com/leassis/curriculum-api/commit/c1aef648eb1527b9451f7b16e377e2868a0f1df8))
* **tailor:** order bullets by the job and settle clashing prompt rules ([1f89622](https://github.com/leassis/curriculum-api/commit/1f8962214c8de8a9c546cd7b7bf7382373603967))
* **tailor:** show item names instead of internal ids in omissions ([6a58d10](https://github.com/leassis/curriculum-api/commit/6a58d10ab675cf59b28aa4e678c37bb63db4b40b))
* **tailor:** use a neutral domain for the bullet example ([b524a4f](https://github.com/leassis/curriculum-api/commit/b524a4fbc6fe340b3b1c0b7c560dec5785438ba2))

## [0.6.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.5.0...curriculum-api-v0.6.0) (2026-11-28)


### Features

* **config:** accept a printTemplate option ([21733bf](https://github.com/leassis/curriculum-api/commit/21733bff00161a0d4e89519c2727ab1dde38cf1e))
* **print:** add print template types and the default template ([ff00f8e](https://github.com/leassis/curriculum-api/commit/ff00f8e472765aad0c5e0298787c2dc94f3ac6bb))
* **print:** add the Inline component for inline markdown ([26cc599](https://github.com/leassis/curriculum-api/commit/26cc599b8e2c57e37f728e93a67abfe216801119))
* **print:** add the Text component for multi-line text ([6e879fc](https://github.com/leassis/curriculum-api/commit/6e879fc50397cd078a9f463770c8bbb3b3328fd2))
* **print:** build the print chrome as one element ([fc2c57a](https://github.com/leassis/curriculum-api/commit/fc2c57a4327c87f7697e0f838560dbcac7124490))
* **print:** export the print template API ([87bed8f](https://github.com/leassis/curriculum-api/commit/87bed8f009ae815e018bb5883ce3cd1946c3b26f))
* **print:** render the host print template ([4b51227](https://github.com/leassis/curriculum-api/commit/4b51227407a0583741b8f099c7f26ed21c9d0563))
* **print:** show certifications and courses on one line ([1696a3e](https://github.com/leassis/curriculum-api/commit/1696a3ea923d70191f0401dba99219e7a9481c75))
* **print:** show language and level on one line ([3e3bee1](https://github.com/leassis/curriculum-api/commit/3e3bee1677ec52a3ccb554845b31e1336335ad5f))


### Bug Fixes

* **config:** treat a null printTemplate as unset ([0698af0](https://github.com/leassis/curriculum-api/commit/0698af0dc3ba892c22dcd40924c4fe7e9b2cf10c))
* **print:** drop empty list lines in Text ([ed9b8f4](https://github.com/leassis/curriculum-api/commit/ed9b8f453ba8e98ccdb827b7b70284b9b8ffdc9c))
* **print:** warn about personal data in every printed field ([5f2dbfb](https://github.com/leassis/curriculum-api/commit/5f2dbfb0bfc22a28eb088cb4acea0ef6cc9aad9e))
* **seed:** refresh default prompts on an existing profile ([af9eca9](https://github.com/leassis/curriculum-api/commit/af9eca943d7b08cb040ff957110df4d6dc44ccf8))

## [0.5.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.4.0...curriculum-api-v0.5.0) (2026-11-27)


### Features

* **admin:** add the new chat autofill rule ([6406736](https://github.com/leassis/curriculum-api/commit/64067369d827164f305155357fe467d6c4c27027))
* **admin:** autofill the edit chat form from the chosen resume ([3728b5e](https://github.com/leassis/curriculum-api/commit/3728b5e0c94cbb967279112f8dbb2f0cb5430ede))
* **admin:** autofill the new chat form from the chosen resume ([b122396](https://github.com/leassis/curriculum-api/commit/b122396604bf6b84f2f8c9af622438a5b34323c1))
* **admin:** confirm every destructive action with a red button for deletes ([fc10483](https://github.com/leassis/curriculum-api/commit/fc10483c56486b327ffa5459f3b947d4483e6a81))
* **admin:** edit a recruiter chat from the chats page ([42708a8](https://github.com/leassis/curriculum-api/commit/42708a86b3812726df2036af6bdf771c2fbb8a4a))
* **admin:** put the resume select first in the chat form ([6595115](https://github.com/leassis/curriculum-api/commit/659511595c40069333ee69236e5cf204fa38237f))
* **admin:** render autofill fields and notices in the chat form ([2a93f87](https://github.com/leassis/curriculum-api/commit/2a93f87f99095bc3ff61aa7f474c6b95c9ef22d0))
* **admin:** render the chat form in edit mode ([35eb88a](https://github.com/leassis/curriculum-api/commit/35eb88a5b04ee6598056328b797e4d4690ddd4fa))
* **admin:** replace the browser confirm with a styled dialog ([b3f7024](https://github.com/leassis/curriculum-api/commit/b3f7024ba5bd740453104cd73010a2050fda1394))
* **admin:** save the short job description from resume options ([4f86782](https://github.com/leassis/curriculum-api/commit/4f86782150dcbdf97ec11cf30daea53803d84ab1))
* **admin:** show the short job description in the resume editor ([f78f0ff](https://github.com/leassis/curriculum-api/commit/f78f0ff23ef4ada6e777c7af8dc9f8fabdfcb809))
* **chats:** add a guarded recruiter chat update to the repository ([285c29f](https://github.com/leassis/curriculum-api/commit/285c29f866c232c201361fa75b2df303ba6c014d))
* **chats:** expose resume context to the admin ([f4a4d6a](https://github.com/leassis/curriculum-api/commit/f4a4d6ad64ed1b513a2173390ad7d19005dbc6ad))
* **chats:** read a tailored resume's company and short job description ([87b62cf](https://github.com/leassis/curriculum-api/commit/87b62cf0884a45ade8d6498d87b01cb968019e62))
* **chats:** update a recruiter chat in place ([85c8b23](https://github.com/leassis/curriculum-api/commit/85c8b23000bee6ca1440138750c1f095811c7965))
* **db:** add tailored_resumes.job_description_short ([4751150](https://github.com/leassis/curriculum-api/commit/4751150c53ca154172f8af207f46ecca5eb26432))
* **db:** make seed upsert the default prompts ([060df1e](https://github.com/leassis/curriculum-api/commit/060df1ef2b2e02978a05f31cffa131795ff0e318))
* **llm:** have the recruiter assistant lead with matches, not gaps ([8f4d1c6](https://github.com/leassis/curriculum-api/commit/8f4d1c620455eab3ba4f4dcf54c7de6cf6956aab))
* **resumes:** let the owner edit the company in resume options ([86a8246](https://github.com/leassis/curriculum-api/commit/86a8246d2a0f9404b9ad03f0776b36a606c14db0))
* **resumes:** let the owner edit the short job description ([282188b](https://github.com/leassis/curriculum-api/commit/282188bd046464063376d10b543ca2c1721a6e43))
* **resumes:** store the short job description on generation ([9b54e48](https://github.com/leassis/curriculum-api/commit/9b54e488ac1f0df9d16862d74fcea19a77a2cdb8))
* **tailor:** add short job description rules and normaliser ([f48f48f](https://github.com/leassis/curriculum-api/commit/f48f48f24f9de479fa1e9c9800ff59831db1ff18))
* **tailor:** carry the short job description through finish ([aa65c94](https://github.com/leassis/curriculum-api/commit/aa65c9434f3fa5904746f742efb4c04521d02685))
* **tailor:** request a short job description in the tailor output ([dc44992](https://github.com/leassis/curriculum-api/commit/dc44992e19e288750a843826f99398d563c1ce3f))


### Bug Fixes

* **admin:** import the resume context type from the service ([aa7a7e9](https://github.com/leassis/curriculum-api/commit/aa7a7e94d531c65368def9fa27e77b6fc0f0ebd4))
* **chats:** save an expired chat with its stored expiry ([c4453cc](https://github.com/leassis/curriculum-api/commit/c4453cc93c7c30cd7dc8247edd028a794abf4dd1))
* **llm:** answer recruiter fit questions instead of refusing them ([2bb1bd9](https://github.com/leassis/curriculum-api/commit/2bb1bd94939a64f8336d7cec3a1fc3eda1a827b1))
* **tailor:** pin the sentence end rule and prove the chat snapshot ([462a8c8](https://github.com/leassis/curriculum-api/commit/462a8c8f07fba7ea842050f097aab6cbe2baa676))

## [0.4.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.3.1...curriculum-api-v0.4.0) (2026-11-26)


### Features

* **admin:** add configurable favicon URL to admin pages ([8c202e9](https://github.com/leassis/curriculum-api/commit/8c202e94caa3d1965f7d5ca834c016c62f80e0d2))


### Bug Fixes

* **db:** make db:migrate and db:seed env files optional ([e494738](https://github.com/leassis/curriculum-api/commit/e494738e0b3305b114578017a1bb58983cefed3b))

## [0.3.1](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.3.0...curriculum-api-v0.3.1) (2026-11-25)


### Bug Fixes

* **test:** name Docker in every container start failure ([8faabd3](https://github.com/leassis/curriculum-api/commit/8faabd322f1bb38a4642684985fe952232434609))

## [0.3.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.2.0...curriculum-api-v0.3.0) (2026-11-24)


### Features

* **admin:** accept resume tracking fields on create and save ([4c97ed3](https://github.com/leassis/curriculum-api/commit/4c97ed393d6fb3ced009b33a4f7dcec97090255c))
* **admin:** add additional information and looking forward next to the profile ([36a307c](https://github.com/leassis/curriculum-api/commit/36a307c3f94109e99fccd8bdfa7115bfa2c71f99))
* **admin:** full-width chat list with bordered icon actions ([67adeb5](https://github.com/leassis/curriculum-api/commit/67adeb5cb49c57d026a6707b3cccd7b8fdcc6ae0))
* **admin:** show job link, recruiter name and notes on resumes ([6ead629](https://github.com/leassis/curriculum-api/commit/6ead6297fe2439f4a8ffc775b0120563090b6317))
* **career:** append profile sections to a career body ([2ceec0f](https://github.com/leassis/curriculum-api/commit/2ceec0fe5f7b073221cc89f4691802f6e08220ad))
* **chat:** send additional information and looking forward next to the public chat ([c73fcc2](https://github.com/leassis/curriculum-api/commit/c73fcc2dfdc249b32f4b384ffda20ebd1f334006))
* **chat:** send profile sections to recruiter chats ([3d8c571](https://github.com/leassis/curriculum-api/commit/3d8c57167022cad8045eab78fd52f4c347d87ea8))
* **db:** add owner notes columns to tailored_resumes and profile ([0fdcb55](https://github.com/leassis/curriculum-api/commit/0fdcb555b9e762a383ea9910d8073cd80f833916))
* **resumes:** persist tracking fields in the repository ([6c7364e](https://github.com/leassis/curriculum-api/commit/6c7364e897eb9c72f6721cd54be79ed68cdf7c8b))
* **resumes:** send additional information to the tailor ([1f7978e](https://github.com/leassis/curriculum-api/commit/1f7978e95e6565195645e575dc97a3afa33d0e8a))
* **resumes:** validate and save job link, recruiter name and notes ([991557e](https://github.com/leassis/curriculum-api/commit/991557e7cd43a048713b9b5e1e6727852701b5ba))


### Bug Fixes

* **career:** reject truncated CV imports ([9964396](https://github.com/leassis/curriculum-api/commit/99643966a176e06d37081219c672b065edf7a117))
* **design-system:** pin htmx with SRI ([0be53b2](https://github.com/leassis/curriculum-api/commit/0be53b2babca4f571e31be8a10e23c99e2bdf9cf))
* **resumes:** count tracking limits in characters and require http(s):// ([a4ce480](https://github.com/leassis/curriculum-api/commit/a4ce480106d2cc319f5f24b6119ebf00d12c80c1))
* **tailor:** report only experience items in left-out assessment ([5917483](https://github.com/leassis/curriculum-api/commit/5917483b26f1d2fb314716ace8df2b7f9f0b99f9))

## [0.2.0](https://github.com/leassis/curriculum-api/compare/curriculum-api-v0.1.0...curriculum-api-v0.2.0) (2026-11-24)


### ⚠ BREAKING CHANGES

* **db:** migration 0006 drops profile.master_cv and clears every tailored resume's structured document and model; resumes must be generated again from the career library.
* **db:** migration 0004 discards every generated resume text; existing resumes keep their rows and links and must be generated again.

### Features

* **admin:** add career cards and item form ([6adc7b8](https://github.com/leassis/curriculum-api/commit/6adc7b80cbe4eb206369aa6b0c8d236fccd17315))
* **admin:** choose the personal header on the new resume form ([b6f330a](https://github.com/leassis/curriculum-api/commit/b6f330a6f86ceeacd68a759cb0b1ae3715af8596))
* **admin:** edit tailored resumes with career cards ([cae87da](https://github.com/leassis/curriculum-api/commit/cae87dae110eb68b386029b34a64faa13e1bdc26))
* **admin:** edit the career library on the profile page ([4af787d](https://github.com/leassis/curriculum-api/commit/4af787db906aa1113c349f8132e0e2ee5b40033a))
* **admin:** generate on resume create ([785c489](https://github.com/leassis/curriculum-api/commit/785c4890b44756f72cfd92ed6021202110c24284))
* **admin:** pass the assessment to the resume editor ([5a2fac7](https://github.com/leassis/curriculum-api/commit/5a2fac739e25e5c818455e400a9ad38c0485025b))
* **admin:** render the resume document as an edit form ([9bbbfa3](https://github.com/leassis/curriculum-api/commit/9bbbfa391fbdbfa28a5fbdccf98bc006d0af1cc7))
* **admin:** rework admin shell, add toasts, recruiter test chat and chat counts ([f7e11b2](https://github.com/leassis/curriculum-api/commit/f7e11b28999d0a2aa458aa57507d673e0cd7f3e8))
* **admin:** save, reorder and preview the resume document ([b257b2e](https://github.com/leassis/curriculum-api/commit/b257b2ec9be78b11b78c4f0a05c20569f5059c25))
* **admin:** set the import model in settings ([9548369](https://github.com/leassis/curriculum-api/commit/9548369f46215ff4245d4a53498d4f422ef17f7c))
* **admin:** show create-time generation errors in the editor ([82dea74](https://github.com/leassis/curriculum-api/commit/82dea74d5f781e8962412744ec42dce480689f67))
* **admin:** show left out items on tailored resume cards ([13193ca](https://github.com/leassis/curriculum-api/commit/13193ca272ec7f522c9ed708745c683031f5f7a5))
* **admin:** show the resume assessment panels ([bdb144c](https://github.com/leassis/curriculum-api/commit/bdb144c3d5bdcf7a5d7b24f48e0a885a188f2e81))
* build curriculum API with public chat, recruiter chat, tailored resumes and admin ([5b39cf0](https://github.com/leassis/curriculum-api/commit/5b39cf00ec3d70c0639813de92349b1c04e8dba2))
* **career:** add CareerService item operations ([c1c7734](https://github.com/leassis/curriculum-api/commit/c1c7734a274808de0083d4609ebc73bfd685c04f))
* **career:** add pure add, replace, move and remove ([ee3fe4a](https://github.com/leassis/curriculum-api/commit/ee3fe4ab4904131e57ea87583bd4aa1643aa190f))
* **career:** add the Career Item schema and kinds ([42eb1c6](https://github.com/leassis/curriculum-api/commit/42eb1c6e422e16663ecfa85fa751a8e0ca5baf01))
* **career:** add the career library repository ([26b52da](https://github.com/leassis/curriculum-api/commit/26b52da8c92a4f56a9710524a7014d8b64aa3ee8))
* **career:** format dates and meta lines per kind ([c88c2c9](https://github.com/leassis/curriculum-api/commit/c88c2c9b5628f654a76a0f77bfbacf9b8341dd50))
* **career:** map item forms to Career Items and back ([2c91f88](https://github.com/leassis/curriculum-api/commit/2c91f8872880cc4f380e070265be7ff4f091dca5))
* **career:** parse library markdown deterministically ([1d1b6d5](https://github.com/leassis/curriculum-api/commit/1d1b6d58e1eb60ab21c65af726d15797db7edcdc))
* **career:** render the Career Body from items ([827c6e2](https://github.com/leassis/curriculum-api/commit/827c6e2b3affb8ca702639d2ef76a656e0e6da6b))
* **career:** render the library as markdown ([beb0993](https://github.com/leassis/curriculum-api/commit/beb0993a9a8603979ae1c22a6b0a611322694ba6))
* **career:** save library markdown and import pasted text ([7a71725](https://github.com/leassis/curriculum-api/commit/7a717252eb94eeadd8bfe9dd5a2a17b026bd463c))
* **chats:** send the Career Body rendered from items ([fc20035](https://github.com/leassis/curriculum-api/commit/fc20035d13045c59a2244ee05e82e262da7a41d7))
* **db:** add career_library and profile summary ([7af692c](https://github.com/leassis/curriculum-api/commit/7af692ccb7bed1ef35878b40644c95f8c0d44e67))
* **db:** add structured jsonb to tailored_resumes ([0126689](https://github.com/leassis/curriculum-api/commit/012668914ee90c46dc43d5f35d1b18ab1596d15a))
* **db:** drop markdown content from tailored_resumes ([53d07b3](https://github.com/leassis/curriculum-api/commit/53d07b396d157e588631ba0a20589cf87313eff3))
* **db:** drop the markdown master CV ([27bc459](https://github.com/leassis/curriculum-api/commit/27bc459e42e947ac1d92a2c734b54dd0aa90ebad))
* **db:** store the resume assessment ([6983113](https://github.com/leassis/curriculum-api/commit/69831131d5bceb95883eaf1c6bfe918979c71ae9))
* **llm:** add configurable sampling temperature per area ([2935d79](https://github.com/leassis/curriculum-api/commit/2935d79e608ada03b4020a8b571a0a4c80eec7d8))
* **llm:** add structured generateObject to LlmService ([4c6aedf](https://github.com/leassis/curriculum-api/commit/4c6aedf72508a4a81b08f99df35d58fa3c238f0a))
* **llm:** add structured-output settings to the OpenRouter factory ([c91369f](https://github.com/leassis/curriculum-api/commit/c91369f2cebbed39de838ebdfd27b306101a8fe5))
* **llm:** add the fixed import prompt ([f515029](https://github.com/leassis/curriculum-api/commit/f515029b26a9d97e5960202071c0d3e7c80d8de4))
* **recruiter:** send the linked resume document as career body ([2dbeff0](https://github.com/leassis/curriculum-api/commit/2dbeff03be841b6a9ede4521d8ad8013a841f9e7))
* **repositories:** read and write the resume document ([c176e3c](https://github.com/leassis/curriculum-api/commit/c176e3c78b27fce76c3ba43f34f8001c92a9835b))
* **resumes:** add back career items left out of a tailored resume ([a957dbf](https://github.com/leassis/curriculum-api/commit/a957dbf79bbd67baeb91b1a195a921a9d99499fb))
* **resumes:** create and generate in one service call ([170f7a0](https://github.com/leassis/curriculum-api/commit/170f7a02edbad56bcbf1f8e909152a9eb510757d))
* **resumes:** delimit custom instructions in the tailor input ([1c06348](https://github.com/leassis/curriculum-api/commit/1c063481104db2d0ba89c355a8a6b59478d9c146))
* **resumes:** edit tailored items without touching the library ([5267c0a](https://github.com/leassis/curriculum-api/commit/5267c0a3d6fdb3fbc117d1191c1af8071ffad130))
* **resumes:** generate a structured resume with one retry ([390e9cf](https://github.com/leassis/curriculum-api/commit/390e9cff77d4b69d19fca217be472b1093dcf3fa))
* **resumes:** generate v2 documents from the career library ([3e1caf6](https://github.com/leassis/curriculum-api/commit/3e1caf6c6ab312f7bf583bb8516a8a8dd1e7ec92))
* **resumes:** parse the stored document on read ([e81665d](https://github.com/leassis/curriculum-api/commit/e81665d61c31f9e6bd4be903cec672a6cc3fe5b2))
* **resumes:** print and download v2 documents ([82115d8](https://github.com/leassis/curriculum-api/commit/82115d865f53978da1c084613c936ecf96c94f89))
* **resumes:** render print and download from the document ([8b7f4e3](https://github.com/leassis/curriculum-api/commit/8b7f4e346bbf1c47e2613d5d27458892ae4efc98))
* **resumes:** save and edit the resume document ([35c502e](https://github.com/leassis/curriculum-api/commit/35c502ec1cdf33fefa7a5fed2d5588e947cfa238))
* **resumes:** store the personal header chosen on create ([fe374e7](https://github.com/leassis/curriculum-api/commit/fe374e72f55da2ba90104b76bbefad31fc030965))
* **resumes:** store the score, gaps and omissions on generate ([a0cc229](https://github.com/leassis/curriculum-api/commit/a0cc22939ef9e459d94f907bcdd1280e691a1f13))
* **scripts:** add the real-model tailor check ([f5684e0](https://github.com/leassis/curriculum-api/commit/f5684e0ad8fa1bd85e9bc69549a75b89a9909b86))
* **settings:** add the import model area ([f3e50e9](https://github.com/leassis/curriculum-api/commit/f3e50e9fbe117b30d46443339cc682aa68b13228))
* **tailor:** add the model-facing output schema ([cafedb4](https://github.com/leassis/curriculum-api/commit/cafedb45feb27f46cbf432e9d0e8738582b437c8))
* **tailor:** add the Resume Document zod schema ([fb00f87](https://github.com/leassis/curriculum-api/commit/fb00f87163a7a95926a0ab7f0f1c339b7321c4cf))
* **tailor:** add the score rubric and assessment rules ([f140430](https://github.com/leassis/curriculum-api/commit/f14043092a6890a03bbef61516db988875b35b3d))
* **tailor:** ask the model for score, gaps and omissions ([d4533b8](https://github.com/leassis/curriculum-api/commit/d4533b8e126b997038fe8d75bac0c614c8cd2bc0))
* **tailor:** assemble a Resume Document with code-owned headings ([b3048ee](https://github.com/leassis/curriculum-api/commit/b3048ee0fe38a7ad7b4849afe87b52a4a881f1b6))
* **tailor:** assemble v2 documents from library items ([5558094](https://github.com/leassis/curriculum-api/commit/5558094232ec62370a5abb2a96ae9a1b8bb342f0))
* **tailor:** build documents from the editor form and apply item ops ([9ada9ac](https://github.com/leassis/curriculum-api/commit/9ada9ac9a968c8794a8243380c545db8ed9934a3))
* **tailor:** define Resume Document v2 ([8606edf](https://github.com/leassis/curriculum-api/commit/8606edf32a5230d2d73b9c4fbc8ba35cbec3e352))
* **tailor:** filter missing skills and bound the assessment ([39c8699](https://github.com/leassis/curriculum-api/commit/39c8699f18d20e2cb7e994116bfd44f7c3948052))
* **tailor:** finish model output into a document and assessment ([9e6f639](https://github.com/leassis/curriculum-api/commit/9e6f6399307530df277ba939e8120c37d10cc19d))
* **tailor:** parse the Master CV into sections and items ([b15057e](https://github.com/leassis/curriculum-api/commit/b15057e0a194bc58385f2ef1995cf08a18d52322))
* **tailor:** render a Resume Document to markdown ([3c022f1](https://github.com/leassis/curriculum-api/commit/3c022f1e9f7ee6579a0cdb528e6e57a3a18f0549))
* **tailor:** shorten roles that ended more than 15 years ago ([d6797e7](https://github.com/leassis/curriculum-api/commit/d6797e7c6982ad59c903d88fa712f2ba13fdfe16))
* **tailor:** v2 output schema with per-call item ids ([943aba4](https://github.com/leassis/curriculum-api/commit/943aba4a95dd70e3c9525eca17a451d924888e41))


### Bug Fixes

* **admin:** draw the ongoing box as a round control with a muted label ([d1b332a](https://github.com/leassis/curriculum-api/commit/d1b332a0514c9a0ac54de3f3ae17b33b18e40a10))
* **admin:** look up create errors by own property ([d131c59](https://github.com/leassis/curriculum-api/commit/d131c59e68d263fd44ee0d73f91181c261675d24))
* **admin:** show create-time generation errors in red ([316e17d](https://github.com/leassis/curriculum-api/commit/316e17d1c988c558717da344077c769d079a19d5))
* **career:** reject an organisation or location that reads as a date ([7d20974](https://github.com/leassis/curriculum-api/commit/7d20974e7203c8b7fd798c048097baeea2d120f8))
* **db:** add pool timeouts, guard test resets, print migrate target ([18c003b](https://github.com/leassis/curriculum-api/commit/18c003b73626148065584ec09db860baa5aa5bad))
* **db:** use client-side query_timeout, PgBouncer rejects statement_timeout ([a3529d7](https://github.com/leassis/curriculum-api/commit/a3529d7a550d9a96ceaa7f839d6e81713d7778cd))
* **repositories:** accept headerFields on resume insert ([f357ab1](https://github.com/leassis/curriculum-api/commit/f357ab140e2115af488681fba4984f107dfea0ff))
* **resumes:** answer 503 when generation fails twice ([d9ca09d](https://github.com/leassis/curriculum-api/commit/d9ca09d1250f5a2a2ab886ba38a275320b9819a5))
* **resumes:** answer a clear message at the 200-item resume limit ([6d9910a](https://github.com/leassis/curriculum-api/commit/6d9910a5478e9b00d34500c7c258fa7e436351f5))
* **resumes:** ask the model to keep and rank every resume section ([6f08c2d](https://github.com/leassis/curriculum-api/commit/6f08c2ddc01bffa5ad1307e043a0ebd048964051))
* **resumes:** lock the resume row while a change is read and written ([893cebd](https://github.com/leassis/curriculum-api/commit/893cebde273f47bfacbf50d9af86e92fe7c9abb1))
* **resumes:** read Personal Info and the profile before locking the resume row ([d05acda](https://github.com/leassis/curriculum-api/commit/d05acda5a283bedc52ac189b2c42ee42bdfeb193))
* **resumes:** reject a master cv that contains the full name ([6831f74](https://github.com/leassis/curriculum-api/commit/6831f748ae4e475f9b8ea85b37aee2fa27758813))
* **resumes:** reject empty or too long cv headings before generating ([c0703d7](https://github.com/leassis/curriculum-api/commit/c0703d7ddf6edfac85754edb651cd7cb1b0b2a04))
* **resumes:** restore omitted certifications, courses, skills and languages ([ca2e9bf](https://github.com/leassis/curriculum-api/commit/ca2e9bfcb69b44cb34a54d4dbc18a8fa58f67366))
* **scripts:** load .env.local in verify:tailor ([2870fed](https://github.com/leassis/curriculum-api/commit/2870fed804761e7753a1075f091550292aee1c1f))
* **tailor:** apply form ops to the clicked item after empty sections ([4149394](https://github.com/leassis/curriculum-api/commit/41493945624d91f00bb0325ab2e866a1ea73bc37))
* **tailor:** strip prefixes on every line and flatten headings and bullets ([9a542c7](https://github.com/leassis/curriculum-api/commit/9a542c78c653595794d2d736e6115934dcc7bab0))

## 0.1.0 (2026-11-22)


### Features

* build curriculum API with public chat, recruiter chat, tailored resumes and admin ([5b39cf0](https://github.com/leassis/curriculum-api/commit/5b39cf00ec3d70c0639813de92349b1c04e8dba2))
