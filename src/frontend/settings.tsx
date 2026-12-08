import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Form,
  FormFooter,
  FormSection,
  Heading,
  HelperMessage,
  Label,
  RadioGroup,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import type { GetSettingsResult, SaveSettingsResult } from '../resolvers/settings';

const CONNECTOR_OPTIONS = [
  { name: 'connector', value: 'demo', label: 'Demo data' },
  { name: 'connector', value: 'rentUrRide', label: 'RentUrRide (not set up yet)' },
];

const SettingsApp = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connector, setConnector] = useState<string>('demo');
  const [policyPageId, setPolicyPageId] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    invoke('getSettings')
      .then((raw) => {
        if (!active) return;
        const res = raw as GetSettingsResult;
        setConnector(res.settings.connector);
        setPolicyPageId(res.settings.policyPageId ?? '');
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage('Could not load settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async () => {
    setSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      const res = (await invoke('saveSettings', {
        connector,
        policyPageId,
      })) as SaveSettingsResult;
      if (res.ok) {
        setConnector(res.settings.connector);
        setPolicyPageId(res.settings.policyPageId ?? '');
        const msg = res.pageTitle
          ? `Settings saved. Policy page: ${res.pageTitle}`
          : 'Settings saved.';
        setSuccessMessage(msg);
      } else {
        setErrorMessage(res.error);
      }
    } catch {
      setErrorMessage('Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Spinner size="medium" />;
  }

  return (
    <Stack space="space.200">
      <Heading as="h2">Fleet Desk Settings</Heading>
      {successMessage && (
        <SectionMessage appearance="success">
          <Text>{successMessage}</Text>
        </SectionMessage>
      )}
      {errorMessage && (
        <SectionMessage appearance="error">
          <Text>{errorMessage}</Text>
        </SectionMessage>
      )}
      <Form onSubmit={handleSubmit}>
        <FormSection>
          <Stack space="space.200">
            <Stack space="space.050">
              <Label labelFor="connector">Rental connector</Label>
              <RadioGroup
                name="connector"
                options={CONNECTOR_OPTIONS}
                value={connector}
                onChange={(e) => setConnector(e.target.value)}
              />
            </Stack>
            <Stack space="space.050">
              <Label labelFor="policyPageId">Confluence policy page ID</Label>
              <Textfield
                id="policyPageId"
                name="policyPageId"
                value={policyPageId}
                onChange={(e) => setPolicyPageId(e.target.value)}
                placeholder="e.g. 12345678"
              />
              <HelperMessage>The number in the Confluence page URL</HelperMessage>
            </Stack>
          </Stack>
        </FormSection>
        <FormFooter>
          <Button appearance="primary" type="submit" isDisabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </FormFooter>
      </Form>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <SettingsApp />
  </React.StrictMode>,
);
