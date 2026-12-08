import {
  createForgeConfluencePort,
  createForgeJiraPort,
  createForgeSettingsPort,
  type ActionPorts,
} from './platform';
import { getClaimContextAction, type GetClaimContextPayload } from './actions/getClaimContext';
import { getCarHistoryAction, type GetCarHistoryPayload } from './actions/getCarHistory';
import { getPolicyAction, type GetPolicyPayload } from './actions/getPolicy';
import { saveClaimFileAction, type SaveClaimFilePayload } from './actions/saveClaimFile';

function createRealPorts(): ActionPorts {
  return {
    jira: createForgeJiraPort(),
    confluence: createForgeConfluencePort(),
    settings: createForgeSettingsPort(),
  };
}

export async function getClaimContext(payload: GetClaimContextPayload) {
  return getClaimContextAction(payload, createRealPorts());
}

export async function getCarHistory(payload: GetCarHistoryPayload) {
  return getCarHistoryAction(payload, createRealPorts());
}

export async function getPolicy(payload: GetPolicyPayload) {
  return getPolicyAction(payload, createRealPorts());
}

export async function saveClaimFile(payload: SaveClaimFilePayload) {
  return saveClaimFileAction(payload, createRealPorts());
}
