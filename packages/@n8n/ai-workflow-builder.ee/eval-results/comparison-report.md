# Evaluation Comparison Report: One-Shot vs Multi-Agent

**Generated:** 2026-01-20
**Test Cases:** 10 (default-prompts.csv)

## Executive Summary

| Metric | One-Shot | Multi-Agent |
|--------|----------|-------------|
| **Pass Rate (llm-judge)** | 80% | 0% |
| **Pass Rate (programmatic)** | 90% | 0% |
| **Avg Score (llm-judge)** | 70% | 0% |
| **Avg Score (programmatic)** | 88% | 0% |
| **Total Duration (llm-judge)** | 694.8s | 435.8s |
| **Total Duration (programmatic)** | 556.4s | 1603.5s |
| **Errors** | 2 | 20 (all tests) |

## Key Finding

**The multi-agent system failed completely** with all 10 test cases resulting in errors. The consistent error message "Invalid workflow state: workflow or messages missing" indicates a fundamental issue with how the multi-agent system returns workflow state to the evaluation framework.

## Detailed Results

### One-Shot Agent Performance

#### LLM-Judge Suite
- **Pass:** 8 | **Fail:** 0 | **Error:** 2
- **Pass Rate:** 80%
- **Average Score:** 70%
- **Evaluator Averages:**
  - LLM-Judge: 82.25%
  - Programmatic: 94.75%

#### Programmatic Suite
- **Pass:** 9 | **Fail:** 0 | **Error:** 1
- **Pass Rate:** 90%
- **Average Score:** 87.55%
- **Evaluator Average:** 97.28%

### Multi-Agent Performance

#### Both Suites
- **Pass:** 0 | **Fail:** 0 | **Error:** 10
- **Pass Rate:** 0%
- **Average Score:** 0%
- **Error Type:** All tests returned "Invalid workflow state: workflow or messages missing"

## Per-Test-Case Breakdown

| # | Prompt (truncated) | One-Shot LLM | One-Shot Prog | Multi-Agent |
|---|-------------------|--------------|---------------|-------------|
| 1 | Monday morning email analysis... | 90% PASS | 96% PASS | ERROR |
| 2 | Nightly news fetch with AI summary... | 84% PASS | 100% PASS | ERROR |
| 3 | Morning weather report email... | 98% PASS | 100% PASS | ERROR |
| 4 | Invoice processing from PDF... | ERROR | ERROR | ERROR |
| 5 | Web form lead qualification... | 71% PASS | 96% PASS | ERROR |
| 6 | Database monitor with Slack... | 95% PASS | 100% PASS | ERROR |
| 7 | GitHub issues auto-labeling... | 92% PASS | 96% PASS | ERROR |
| 8 | CSV processing to Google Sheets... | 94% PASS | 100% PASS | ERROR |
| 9 | E-commerce order processing... | ERROR | 100% PASS | ERROR |
| 10 | Content moderation workflow... | 75% PASS | 87% PASS | ERROR |

## Error Analysis

### One-Shot Errors (2 cases)
1. **Test #4 (Invoice processing):** "One-shot agent did not produce a workflow"
2. **Test #9 (E-commerce orders):** "One-shot agent did not produce a workflow" (LLM-judge only)

### Multi-Agent Errors (All 10 cases)
- **Error Type:** "Invalid workflow state: workflow or messages missing"
- **Root Cause:** The multi-agent system appears to not properly return the workflow object or messages in the expected format for the evaluation framework.
- **Test #10 Additional Error:** Timed out after 1200000ms (20 minutes) in workflow_generation

## Performance Timing Comparison

| Test | One-Shot LLM-Judge | One-Shot Programmatic | Multi-Agent |
|------|-------------------|----------------------|-------------|
| 1 | 60.0s | 34.2s | 38.8s |
| 2 | 79.7s | 43.4s | 51.2s |
| 3 | 54.7s | 42.0s | 42.2s |
| 4 | 74.6s | 184.2s | 67.9s |
| 5 | 81.8s | 58.1s | 53.9s |
| 6 | 50.0s | 32.0s | 28.1s |
| 7 | 52.8s | 33.4s | 33.7s |
| 8 | 64.8s | 45.0s | 43.2s |
| 9 | 38.6s | 38.0s | 34.8s |
| 10 | 137.7s | 46.1s | 1200.0s (timeout) |

## Recommendations

1. **Fix Multi-Agent Integration:** The multi-agent system has a critical issue with returning workflow state. This must be fixed before it can be properly evaluated.

2. **Investigate One-Shot Failures:** Two test cases (invoice processing and e-commerce orders) consistently fail on one-shot. These may require:
   - More complex multi-step reasoning
   - Better node type discovery
   - Improved error handling

3. **Re-run After Fixes:** Once the multi-agent integration is fixed, re-run this comparison to get accurate performance metrics.

## Conclusion

Currently, the **one-shot agent is the only viable option** with:
- 80-90% pass rate
- 70-88% average scores
- Consistent performance across most test cases

The multi-agent system requires debugging before meaningful comparison can be made.
