# Evaluation Comparison Report: One-Shot vs Multi-Agent

**Generated:** 2026-01-20
**Test Cases:** 10 (default-prompts.csv)

## Executive Summary

| Metric | One-Shot | Multi-Agent | Winner |
|--------|----------|-------------|--------|
| **Pass Rate (llm-judge)** | 80% | 100% | Multi-Agent |
| **Pass Rate (programmatic)** | 90% | 100% | Multi-Agent |
| **Avg Score (llm-judge)** | 70% | 89% | Multi-Agent |
| **Avg Score (programmatic)** | 88% | 97% | Multi-Agent |
| **Total Duration (llm-judge)** | 694.8s | 1632.3s | One-Shot |
| **Total Duration (programmatic)** | 556.4s | 1390.5s | One-Shot |
| **Errors** | 2 | 0 | Multi-Agent |

## Key Finding

**The multi-agent system outperforms one-shot on quality metrics** with 100% pass rate and higher scores across both evaluation suites. However, it requires approximately 2-2.5x more time to generate workflows.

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

#### LLM-Judge Suite
- **Pass:** 10 | **Fail:** 0 | **Error:** 0
- **Pass Rate:** 100%
- **Average Score:** 88.66%
- **Evaluator Averages:**
  - LLM-Judge: 82.34%
  - Programmatic: 97.50%

#### Programmatic Suite
- **Pass:** 10 | **Fail:** 0 | **Error:** 0
- **Pass Rate:** 100%
- **Average Score:** 97.50%
- **Evaluator Average:** 97.50%

## Per-Test-Case Breakdown

| # | Prompt (truncated) | One-Shot LLM | One-Shot Prog | Multi-Agent LLM | Multi-Agent Prog |
|---|-------------------|--------------|---------------|-----------------|------------------|
| 1 | Monday morning email analysis... | 90% PASS | 96% PASS | 87% PASS | 100% PASS |
| 2 | Nightly news fetch with AI summary... | 84% PASS | 100% PASS | 94% PASS | 100% PASS |
| 3 | Morning weather report email... | 98% PASS | 100% PASS | 99% PASS | 100% PASS |
| 4 | Invoice processing from PDF... | ERROR | ERROR | 92% PASS | 87% PASS |
| 5 | Web form lead qualification... | 71% PASS | 96% PASS | 94% PASS | 100% PASS |
| 6 | Database monitor with Slack... | 95% PASS | 100% PASS | 89% PASS | 100% PASS |
| 7 | GitHub issues auto-labeling... | 92% PASS | 96% PASS | 84% PASS | 100% PASS |
| 8 | CSV processing to Google Sheets... | 94% PASS | 100% PASS | 78% PASS | 100% PASS |
| 9 | E-commerce order processing... | ERROR | 100% PASS | 91% PASS | 100% PASS |
| 10 | Content moderation workflow... | 75% PASS | 87% PASS | 79% PASS | 87% PASS |

## Error Analysis

### One-Shot Errors (2 cases)
1. **Test #4 (Invoice processing):** "One-shot agent did not produce a workflow"
2. **Test #9 (E-commerce orders):** "One-shot agent did not produce a workflow" (LLM-judge only)

### Multi-Agent Errors
- **None** - All 10 test cases completed successfully

## Performance Timing Comparison

| Test | One-Shot LLM-Judge | One-Shot Programmatic | Multi-Agent LLM | Multi-Agent Prog |
|------|-------------------|----------------------|-----------------|------------------|
| 1 | 60.0s | 34.2s | 132.3s | 113.2s |
| 2 | 79.7s | 43.4s | 143.5s | 127.2s |
| 3 | 54.7s | 42.0s | 106.4s | 104.7s |
| 4 | 74.6s | 184.2s | 256.0s | 226.6s |
| 5 | 81.8s | 58.1s | 240.1s | 202.6s |
| 6 | 50.0s | 32.0s | 125.1s | 97.4s |
| 7 | 52.8s | 33.4s | 166.2s | 129.1s |
| 8 | 64.8s | 45.0s | 135.4s | 104.7s |
| 9 | 38.6s | 38.0s | 123.5s | 105.3s |
| 10 | 137.7s | 46.1s | 203.8s | 179.6s |
| **Total** | 694.8s | 556.4s | 1632.3s | 1390.5s |

## Trade-off Analysis

### Multi-Agent Advantages
- **100% reliability** - No errors or failed workflow generations
- **Higher quality scores** - 89% vs 70% (LLM-judge), 97% vs 88% (programmatic)
- **Handles complex prompts** - Successfully processes invoice and e-commerce workflows that one-shot fails on

### One-Shot Advantages
- **2-2.5x faster** - Average ~60s vs ~150s per workflow
- **Lower cost** - Fewer API calls due to single-pass generation

## Conclusion

**The multi-agent system is now the recommended approach** with:
- 100% pass rate (vs 80-90% for one-shot)
- 89-97% average scores (vs 70-88% for one-shot)
- Zero errors across all test cases

The trade-off is approximately 2x longer generation time, which is acceptable given the significant quality and reliability improvements.
