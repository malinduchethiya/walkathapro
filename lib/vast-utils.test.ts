import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseVastDurationSeconds,
  parseVastXml,
  resolveVastChain,
  selectBestMediaFile,
} from './vast-utils';

const SAMPLE_WRAPPER_XML = `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="3.0">
  <Ad id="6294516">
    <Wrapper>
      <AdSystem>ExoClick</AdSystem>
      <VASTAdTagURI><![CDATA[https://example.com/inline-vast.xml]]></VASTAdTagURI>
      <Impression id="msgtr"><![CDATA[https://s.magsrv.com/vregister.php?t=imp]]></Impression>
      <Error><![CDATA[https://s.magsrv.com/error?code=[ERRORCODE]]]></Error>
      <Creatives>
        <Creative>
          <Linear>
            <TrackingEvents>
              <Tracking event="start"><![CDATA[https://s.magsrv.com/track?ev=start]]></Tracking>
              <Tracking event="complete"><![CDATA[https://s.magsrv.com/track?ev=complete]]></Tracking>
            </TrackingEvents>
            <VideoClicks>
              <ClickTracking><![CDATA[https://s.magsrv.com/click]]></ClickTracking>
            </VideoClicks>
          </Linear>
        </Creative>
      </Creatives>
    </Wrapper>
  </Ad>
</VAST>`;

const SAMPLE_INLINE_XML = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<VAST version="4.2" xmlns="http://www.iab.com/VAST">
  <Ad id="1" adType="video">
    <InLine>
      <AdSystem version="1">advertiser</AdSystem>
      <Impression><![CDATA[https://advertiser.example/imp.gif?a=1&b=2]]></Impression>
      <Creatives>
        <Creative sequence="1" id="1">
          <Linear skipoffset="00:00:05">
            <Duration>00:00:30</Duration>
            <MediaFiles>
              <MediaFile id="1" delivery="progressive" type="video/mp4" width="720" height="960"><![CDATA[https://cdn.example.com/ad.mp4]]></MediaFile>
              <MediaFile id="2" delivery="progressive" type="application/x-shockwave-flash" width="640" height="360"><![CDATA[https://cdn.example.com/ad.swf]]></MediaFile>
            </MediaFiles>
            <VideoClicks>
              <ClickThrough id="1"><![CDATA[https://advertiser.example/landing?ref=vast]]></ClickThrough>
            </VideoClicks>
          </Linear>
        </Creative>
      </Creatives>
    </InLine>
  </Ad>
</VAST>`;

test('parseVastDurationSeconds handles HH:MM:SS and percentage strings', () => {
  assert.equal(parseVastDurationSeconds('00:00:05'), 5);
  assert.equal(parseVastDurationSeconds('00:01:30'), 90);
  assert.equal(parseVastDurationSeconds('25%', 20), 5);
  assert.equal(parseVastDurationSeconds('invalid'), null);
});

test('parseVastXml returns empty for unfilled VAST response', () => {
  const empty = parseVastXml('<?xml version="1.0"?><VAST version="3.0"/>');
  assert.equal(empty.kind, 'empty');
  assert.equal(empty.mediaFiles.length, 0);
});

test('selectBestMediaFile chooses browser-playable MP4 over Flash', () => {
  const parsed = parseVastXml(SAMPLE_INLINE_XML);
  const selected = selectBestMediaFile(parsed.mediaFiles);
  assert.ok(selected);
  assert.equal(selected.url, 'https://cdn.example.com/ad.mp4');
  assert.equal(selected.type, 'video/mp4');
});

test('resolveVastChain resolves Wrapper to InLine and merges tracking beacons', async () => {
  const mockFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.includes('vast.php') ? SAMPLE_WRAPPER_XML : SAMPLE_INLINE_XML;
    return new Response(body, { status: 200 });
  }) as typeof fetch;

  const resolved = await resolveVastChain(
    'https://s.magsrv.com/v1/vast.php?idz=6128034',
    mockFetch
  );

  assert.ok(resolved);
  assert.equal(resolved.mediaFile.url, 'https://cdn.example.com/ad.mp4');
  assert.equal(resolved.skipOffsetSeconds, 5);
  assert.equal(resolved.durationSeconds, 30);
  assert.equal(resolved.clickThrough, 'https://advertiser.example/landing?ref=vast');
  assert.deepEqual(resolved.impressions, [
    'https://s.magsrv.com/vregister.php?t=imp',
    'https://advertiser.example/imp.gif?a=1&b=2',
  ]);
  assert.deepEqual(resolved.tracking.start, ['https://s.magsrv.com/track?ev=start']);
  assert.deepEqual(resolved.clickTracking, ['https://s.magsrv.com/click']);
});
