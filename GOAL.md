Project Milestone: v0.14 - Scientific and Thesis Writing Norm Pack v0

1. Version Completion Requirements
- Domain Expansion: Establish the "Scientific and Thesis Writing Norm Pack" to prove the Truth Kernel can govern highly unstructured academic writing via structural artifacts.
- Review-Only Execution: The harness must operate purely in review-only mode, ingesting static manuscript drafts, structured claim maps, and ethics declarations.
- Academic Obligations: Implement obligations for Claim-Evidence Traceability (every core academic claim must map to a valid citation or data source), Ethics and Compliance Checks (conflict of interest, data availability, CRediT), and Figure Source Tracking.

2. Development Constraints
- Architectural Purity: Maintain the absolute domain neutrality achieved in v0.13.1. Zero academic-specific keywords (e.g., "citation", "CRediT", "hypothesis") should enter the core engine or global contracts.
- External Verifier Delegation: Rely on structured artifacts (e.g., claim_map.json) and external static verification exit codes rather than fragile natural language text scanning.

3. Project Structure Constraints
- Norm Pack Location: Create a new isolated directory at norm-packs/paper-writing/v0/ containing profile.json and any domain-specific schemas.
- Benchmark Sandbox: Establish test/fixtures/v0.14-paper-writing/ to house mock evaluation snapshots.
- Sub-layer Isolation: Ensure absolute decoupling. No dependencies should exist between the paper-writing pack and the data-analysis or software-engineering packs.

4. Execution Methodology
- Step 1: Draft the profile.json for Paper Writing, defining obligations for claim traceability, figure tracking, and compliance checklists.
- Step 2: Define domain-specific schemas for the claim map strictly inside the isolated norm pack directory.
- Step 3: Set up mock evaluation fixtures representing paper drafts and external verifier outputs. Include compliant Happy Path cases and Corrupt Success cases (e.g., hallucinated claims lacking citations).
- Step 4: Run the core engine against these fixtures via the asynchronous check-run adapter to ensure proof gaps are correctly generated for unsupported claims.

5. End/Exit Limitations
- Type Safety: npm run typecheck must report 0 errors.
- Regression Safety: All 130 previous tests must maintain a 100 percent pass rate.
- Trace Persistence: Verify that the EventLogger successfully serializes the new domain evaluations into run-trace.jsonl.
