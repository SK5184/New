/**
 * westgardEngine.js
 * Core statistical and rules engine for the Central IQC Management System.
 * ISO 15189:2022 / NABL 112 Compliant.
 */

export const calculateBasicStats = (values) => {
    if (!values || values.length === 0) return { mean: 0, sd: 0, cv: 0 };
    const n = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    
    if (n === 1) return { mean, sd: 0, cv: 0 };
    
    const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (n - 1);
    const sd = Math.sqrt(variance);
    const cv = mean !== 0 ? (sd / mean) * 100 : 0;
    
    return { mean, sd, cv };
};

export const calculateZScore = (value, targetMean, targetSd) => {
    if (!targetSd || targetSd === 0) return 0;
    return (value - targetMean) / targetSd;
};

export const calculateBias = (currentMean, labMean) => {
    if (!labMean || labMean === 0) return 0;
    return ((currentMean - labMean) / labMean) * 100;
};

export const calculateSigmaMetric = (tea, bias, cv) => {
    if (!cv || cv === 0) return 0;
    return (Math.abs(tea) - Math.abs(bias)) / Math.abs(cv);
};

export const calculateMeasurementUncertainty = (withinLabCV, longTermCV) => {
    // Basic root sum of squares for standard uncertainty
    const uc = Math.sqrt(Math.pow(withinLabCV, 2) + Math.pow(longTermCV, 2));
    // Expanded uncertainty (k=2 for 95% confidence)
    return uc * 2;
};

/**
 * Evaluates Westgard Rules based on a chronological array of z-scores.
 * @param {Array} zScores - Array of chronological z-scores (oldest to newest).
 * @param {Number} currentZ - The current run's z-score to evaluate.
 * @returns {Array} List of triggered rules.
 */
export const evaluateWestgardRules = (zScores, currentZ) => {
    const violations = [];
    const absZ = Math.abs(currentZ);
    
    // 1_3s Rule: 1 point outside 3 SD (Reject)
    if (absZ >= 3) {
        violations.push({ rule: "1_3s", severity: "Reject", desc: "1 point > 3 SD" });
    }
    
    // 1_2s Rule: 1 point outside 2 SD (Warning)
    if (absZ >= 2 && absZ < 3) {
        violations.push({ rule: "1_2s", severity: "Warning", desc: "1 point > 2 SD" });
    }

    if (zScores.length >= 1) {
        const prevZ = zScores[zScores.length - 1];
        
        // 2_2s Rule: 2 consecutive points > 2 SD on the same side of mean
        if (absZ >= 2 && Math.abs(prevZ) >= 2 && (currentZ * prevZ > 0)) {
            violations.push({ rule: "2_2s", severity: "Reject", desc: "2 consecutive points > 2 SD" });
        }
        
        // R_4s Rule: Range between current and previous point > 4 SD
        if (Math.abs(currentZ - prevZ) >= 4) {
            violations.push({ rule: "R_4s", severity: "Reject", desc: "Range between 2 points > 4 SD" });
        }
    }

    if (zScores.length >= 3) {
        // 4_1s Rule: 4 consecutive points > 1 SD on the same side
        const last3 = zScores.slice(-3);
        const all4 = [...last3, currentZ];
        const allAbove1 = all4.every(z => z >= 1);
        const allBelowMinus1 = all4.every(z => z <= -1);
        if (allAbove1 || allBelowMinus1) {
            violations.push({ rule: "4_1s", severity: "Reject", desc: "4 consecutive points > 1 SD" });
        }
    }

    if (zScores.length >= 9) {
        // 10_x Rule: 10 consecutive points on the same side of the mean
        const last9 = zScores.slice(-9);
        const all10 = [...last9, currentZ];
        const allAbove = all10.every(z => z > 0);
        const allBelow = all10.every(z => z < 0);
        if (allAbove || allBelow) {
            violations.push({ rule: "10_x", severity: "Reject", desc: "10 consecutive points on same side of mean" });
        }
    }
    
    if (zScores.length >= 6) {
        // 7T Trend Rule: 7 consecutive points monotonically increasing or decreasing
        const last6 = zScores.slice(-6);
        const all7 = [...last6, currentZ];
        let increasing = true;
        let decreasing = true;
        for (let i = 1; i < all7.length; i++) {
            if (all7[i] <= all7[i-1]) increasing = false;
            if (all7[i] >= all7[i-1]) decreasing = false;
        }
        if (increasing || decreasing) {
            violations.push({ rule: "7_T", severity: "Warning", desc: "7 consecutive points trending" });
        }
    }

    return violations;
};

/**
 * Predicts likely Westgard violations (AI-Assisted Quality Insights)
 */
export const predictQualityTrend = (zScores) => {
    if (zScores.length < 5) return "Stable";
    
    const recent = zScores.slice(-5);
    // Calculate slope of recent z-scores (trend detection)
    const n = recent.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (let i = 0; i < n; i++) {
        sumX += i;
        sumY += recent[i];
        sumXY += i * recent[i];
        sumXX += i * i;
    }
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    if (Math.abs(slope) > 0.4) {
        return "Deteriorating Precision (High Trend Risk)";
    }
    
    const recentMean = recent.reduce((a, b) => a + b, 0) / n;
    if (Math.abs(recentMean) > 1.5) {
        return "Significant Bias Shift detected";
    }
    
    return "Stable";
};
