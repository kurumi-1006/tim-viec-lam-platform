import { Injectable } from '@nestjs/common';

const BUCKETS = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];

type RequestMetric = {
  method: string;
  route: string;
  status: number;
  count: number;
  sum: number;
  buckets: number[];
};

@Injectable()
export class ApiMetricsService {
  private readonly requests = new Map<string, RequestMetric>();

  observe(
    method: string,
    route: string,
    status: number,
    durationSeconds: number,
  ) {
    const safeRoute = normalizeRoute(route);
    const key = `${method}|${safeRoute}|${status}`;
    let metric = this.requests.get(key);
    if (!metric) {
      metric = {
        method,
        route: safeRoute,
        status,
        count: 0,
        sum: 0,
        buckets: BUCKETS.map(() => 0),
      };
      this.requests.set(key, metric);
    }
    metric.count += 1;
    metric.sum += durationSeconds;
    BUCKETS.forEach((bucket, index) => {
      if (durationSeconds <= bucket) metric.buckets[index] += 1;
    });
  }

  render() {
    const lines = [
      '# HELP http_server_requests_total Completed HTTP requests.',
      '# TYPE http_server_requests_total counter',
    ];
    for (const metric of this.requests.values()) {
      const labels = `method="${escapeLabel(metric.method)}",route="${escapeLabel(metric.route)}",status_code="${metric.status}"`;
      lines.push(`http_server_requests_total{${labels}} ${metric.count}`);
    }
    lines.push(
      '# HELP http_server_request_duration_seconds HTTP request duration in seconds.',
      '# TYPE http_server_request_duration_seconds histogram',
    );
    for (const metric of this.requests.values()) {
      const labels = `method="${escapeLabel(metric.method)}",route="${escapeLabel(metric.route)}",status_code="${metric.status}"`;
      BUCKETS.forEach((bucket, index) => {
        lines.push(
          `http_server_request_duration_seconds_bucket{${labels},le="${bucket}"} ${metric.buckets[index]}`,
        );
      });
      lines.push(
        `http_server_request_duration_seconds_bucket{${labels},le="+Inf"} ${metric.count}`,
      );
      lines.push(
        `http_server_request_duration_seconds_sum{${labels}} ${metric.sum.toFixed(6)}`,
      );
      lines.push(
        `http_server_request_duration_seconds_count{${labels}} ${metric.count}`,
      );
    }
    return `${lines.join('\n')}\n`;
  }
}

function normalizeRoute(route: string) {
  return route.startsWith('/') && route.length < 200 ? route : 'unmatched';
}

function escapeLabel(value: string) {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replaceAll('\n', '\\n');
}
