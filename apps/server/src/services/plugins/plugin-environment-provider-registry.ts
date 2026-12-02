import type { NormalizedPluginEnvironmentComposition } from "@get-bb/plugin-sdk/internal/host-policy";
import type { NormalizedPluginEnvironmentProvider } from "@get-bb/plugin-sdk/internal/host-policy";
import { DEFAULT_ENVIRONMENT_PROVIDER_ID } from "../environments/environment-provider-ids.js";
import {
  DEFAULT_PLUGIN_HOOK_TIMEOUT_MS,
  invokeBridgedProvider,
  type PluginHookInvocation,
} from "./plugin-hook-registry.js";

export interface PluginEnvironmentProviderRecord {
  pluginId: string;
  provider: NormalizedPluginEnvironmentProvider;
  icon?: { bytes: Uint8Array; contentType: string; hash: string };
}

export interface PluginEnvironmentCompositionRecord {
  pluginId: string;
  composition: NormalizedPluginEnvironmentComposition;
  icon?: { bytes: Uint8Array; contentType: string; hash: string };
}
export interface PluginEnvironmentProviderBridge {
  listEnvironmentCompositions?(): PluginEnvironmentCompositionRecord[];
  listEnvironmentProviders(): PluginEnvironmentProviderRecord[];
  getEnvironmentProvider(
    id: string,
  ): PluginEnvironmentProviderRecord | undefined;
  invokeProvider<T>(
    record: PluginEnvironmentProviderRecord,
    label: string,
    run: () => Promise<T>,
  ): Promise<PluginHookInvocation<T>>;
  readonly decisionTimeoutMs: number;
}

let bridge: PluginEnvironmentProviderBridge | undefined;
let recheckHandler: ((pluginId: string) => void) | undefined;

export function setPluginEnvironmentProviderBridge(
  next: PluginEnvironmentProviderBridge | undefined,
): void {
  bridge = next;
}

export function listEnvironmentCompositions(): PluginEnvironmentCompositionRecord[] {
  const compositions = bridge?.listEnvironmentCompositions?.() ?? [];
  const { gitWorktree, projectCheckout } = DEFAULT_ENVIRONMENT_PROVIDER_ID;
  return compositions.map((record) => {
    const { composition } = record;
    if (
      composition.id !== "boat" ||
      composition.machineProviderId !== "boat" ||
      composition.environmentProviderId !== gitWorktree ||
      getEnvironmentProvider(gitWorktree) !== undefined ||
      getEnvironmentProvider(projectCheckout) === undefined
    ) {
      return record;
    }
    return {
      ...record,
      composition: {
        ...composition,
        description: "A new Boat sandbox with its own project checkout.",
        environmentProviderId: projectCheckout,
      },
    };
  });
}

export function listEnvironmentProviders(): PluginEnvironmentProviderRecord[] {
  return bridge?.listEnvironmentProviders() ?? [];
}

export function getEnvironmentProvider(
  id: string,
): PluginEnvironmentProviderRecord | undefined {
  return bridge?.getEnvironmentProvider(id);
}

export async function invokeEnvironmentProvider<T>(
  record: PluginEnvironmentProviderRecord,
  label: string,
  run: () => Promise<T>,
): Promise<PluginHookInvocation<T>> {
  return invokeBridgedProvider(bridge, record, label, run);
}

export function environmentProviderDecisionTimeoutMs(): number {
  return bridge?.decisionTimeoutMs ?? DEFAULT_PLUGIN_HOOK_TIMEOUT_MS;
}

export function setEnvironmentProviderRecheckHandler(
  handler: ((pluginId: string) => void) | undefined,
): void {
  recheckHandler = handler;
}

export function requestEnvironmentProviderRecheck(pluginId: string): void {
  recheckHandler?.(pluginId);
}

let provisioningRecheckHandler: ((threadId: string) => void) | undefined;

export function setEnvironmentProvisioningRecheckHandler(
  handler: ((threadId: string) => void) | undefined,
): void {
  provisioningRecheckHandler = handler;
}

export function requestEnvironmentProvisioningRecheck(threadId: string): void {
  provisioningRecheckHandler?.(threadId);
}
