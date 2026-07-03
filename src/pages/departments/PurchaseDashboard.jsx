// PurchaseDashboard.jsx
// MBL QMS — Purchase & Store command dashboard
// Restores the complete ISO 15189:2022 §6.6 Purchase & Store index.

import React from "react";
import PurchaseStoreIndex from "../purchaseStore";

export default function PurchaseDashboard({ role, userName }) {
  return <PurchaseStoreIndex role={role} userName={userName} />;
}