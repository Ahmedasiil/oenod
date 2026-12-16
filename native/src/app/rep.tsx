// 5.0 OENOD Sales: the sales team's own section (see ui/Sales.tsx).
import React from 'react';
import { SalesBody, useSalesMe } from '../ui/Sales';

export default function Sales() {
  const d = useSalesMe();
  return <SalesBody d={d} />;
}
