/**
 * Mock CAPA Integration
 * Simulates triggering a Nonconformity in the QMS CAPA module.
 */

export const triggerCapa = (failedResult, details) => {
  // In a real application, this would POST to the CAPA module API to create a draft NCR.
  console.log("CRITICAL QC FAILURE - TRIGGERING CAPA", failedResult, details);
  
  // Save to a local mock CAPA log for demonstration
  const capaLog = JSON.parse(localStorage.getItem("mock_capa_log") || "[]");
  capaLog.push({
    id: `NCR-${Date.now()}`,
    date: new Date().toISOString(),
    module: "Microbiology QC",
    issue: failedResult,
    details: details,
    status: "Draft"
  });
  localStorage.setItem("mock_capa_log", JSON.stringify(capaLog));
  
  return true;
};
