import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Inline,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tag,
  Text,
} from '@forge/react';
import { invoke, rovo } from '@forge/bridge';
import { formatPeriod } from '../domain/dates';
import { openFleetDesk } from './askFleetDesk';
import type { PanelResult } from '../resolvers/panel';

const PanelApp = () => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PanelResult | null>(null);

  useEffect(() => {
    let active = true;
    invoke('getPanelContext')
      .then((res) => {
        if (active) setData(res as PanelResult);
      })
      .catch(() => {
        if (active) {
          setData({ ok: false, error: 'Could not load claim context.' });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const [askError, setAskError] = useState<string | null>(null);

  const handleAskFleetDesk = () => {
    setAskError(null);
    void openFleetDesk(rovo).then(setAskError);
  };

  if (loading) {
    return <Spinner size="medium" />;
  }

  const booking = data?.ok ? data.booking : undefined;
  const isDemo = booking?.source === 'demo data';

  return (
    <Stack space="space.150">
      {data && !data.ok && (
        <SectionMessage appearance="warning">
          <Text>{data.error ?? 'Could not load claim context.'}</Text>
        </SectionMessage>
      )}
      {booking && (
        <Stack space="space.100">
          <Inline space="space.100" alignBlock="center">
            <Text>
              <Strong>Reference:</Strong> {data?.reference ?? booking.reference}
            </Text>
            {isDemo && <Tag text="demo data" />}
          </Inline>
          <Inline space="space.100" alignBlock="center">
            <Text>
              <Strong>Car:</Strong>{' '}
              {booking.car
                ? `${booking.car.year} ${booking.car.make} ${booking.car.model} (${booking.plate ?? 'not recorded'})`
                : booking.plate
                  ? `not recorded (${booking.plate})`
                  : 'not recorded'}
            </Text>
            {isDemo && <Tag text="demo data" />}
          </Inline>
          <Inline space="space.100" alignBlock="center">
            <Text>
              <Strong>Renter:</Strong> {booking.renterName}
            </Text>
            {isDemo && <Tag text="demo data" />}
          </Inline>
          <Inline space="space.100" alignBlock="center">
            <Text>
              <Strong>Rental period:</Strong> {formatPeriod(booking.start, booking.end)}
            </Text>
            {isDemo && <Tag text="demo data" />}
          </Inline>
          <Inline space="space.100" alignBlock="center">
            <Text>
              <Strong>Amount:</Strong>{' '}
              {booking.amount !== null
                ? `${booking.amount} ${booking.currency} (${booking.paymentStatus})`
                : 'not recorded'}
            </Text>
            {isDemo && <Tag text="demo data" />}
          </Inline>
          <Inline space="space.100" alignBlock="center">
            <Text>
              <Strong>Deposit:</Strong>{' '}
              {booking.depositHeld !== null
                ? `${booking.depositHeld} ${booking.currency}`
                : 'none recorded'}
            </Text>
            {isDemo && <Tag text="demo data" />}
          </Inline>
        </Stack>
      )}
      {data?.settingsNote && (
        <SectionMessage appearance="information">
          <Text>{data.settingsNote}</Text>
        </SectionMessage>
      )}
      {askError && (
        <SectionMessage appearance="warning">
          <Text>{askError}</Text>
        </SectionMessage>
      )}
      <Inline>
        <Button appearance="primary" onClick={handleAskFleetDesk}>
          Ask Fleet Desk
        </Button>
      </Inline>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <PanelApp />
  </React.StrictMode>,
);
