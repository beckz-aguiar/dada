import type { ComponentType } from 'react';
import type { Widget, WIDGETS } from '../domain/content';
import { GitSim } from './git';
import { Charts, Normal, Outlier, Overfit, Regression, Threshold } from './plots';
import { Compare, FilterContext, Flow, GroupBy, Joins, Partition, Star } from './tables';

const REGISTRY: Record<(typeof WIDGETS)[number], ComponentType> = {
  joins: Joins, star: Star, git: GitSim, regression: Regression, outlier: Outlier, threshold: Threshold,
  filter: FilterContext, overfit: Overfit, charts: Charts, groupby: GroupBy, partition: Partition, normal: Normal,
};

export function WidgetView({ widget }: { widget: Widget }) {
  let body;
  if (widget.kind === 'flow') body = <Flow nodes={widget.nodes} />;
  else if (widget.kind === 'compare') body = <Compare options={widget.options} />;
  else {
    const C = REGISTRY[widget.kind];
    body = <C />;
  }
  return <section className="widget" aria-label="Visual interativo">{body}</section>;
}
