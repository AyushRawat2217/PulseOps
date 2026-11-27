export const successfulOutcomes = ['UP', 'DEGRADED']
export const endpointFailures = ['DOWN', 'TIMEOUT', 'NETWORK_ERROR', 'DNS_ERROR', 'TLS_ERROR', 'UNEXPECTED_STATUS']

export function nextHealth(monitor, result, hasIncident) {
  const current = {
    status: monitor.status,
    successes: monitor.consecutive_successes,
    failures: monitor.consecutive_failures,
    firstFailureAt: monitor.first_failure_at,
    transition: null,
  }

  if (successfulOutcomes.includes(result.outcome)) {
    const successes = Math.min(current.successes + 1, monitor.recovery_threshold)
    const recovering = hasIncident || current.status === 'DOWN'
    const recovered = recovering && successes >= monitor.recovery_threshold
    return {
      status: recovering && !recovered ? 'DOWN' : result.outcome,
      successes,
      failures: 0,
      firstFailureAt: null,
      transition: hasIncident && recovered ? 'RECOVERED' : null,
    }
  }

  if (!endpointFailures.includes(result.outcome)) return current
  const failures = Math.min(current.failures + 1, monitor.failure_threshold)
  const down = hasIncident || failures >= monitor.failure_threshold
  return {
    status: down ? 'DOWN' : current.status,
    successes: 0,
    failures,
    firstFailureAt: current.firstFailureAt ?? result.completedAt,
    transition: down && !hasIncident ? 'OPENED' : null,
  }
}

export function isStale(check, monitor, now = Date.now()) {
  const maxAge = Math.max(120, (monitor?.interval_seconds ?? 60) * 2) * 1000
  return !monitor || !monitor.is_active || monitor.archived_at !== null ||
    check.configuration_version !== monitor.configuration_version ||
    (monitor.last_applied_scheduled_at !== null && check.scheduled_at <= monitor.last_applied_scheduled_at) ||
    now - check.scheduled_at.getTime() > maxAge
}
