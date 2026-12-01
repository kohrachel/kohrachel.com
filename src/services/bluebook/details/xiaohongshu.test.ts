import { describe, expect, test } from "bun:test";
import { xiaohongshuNoteDetails } from "./xiaohongshu";

/** A note page reduced to its app data, as the real page lays it out. */
const page = (note: string) =>
  `<html><head><title>A note - rednote</title></head><body>
  <script>window.__INITIAL_STATE__={"global":{"playLaunch":undefined},"noteData":{"data":{"noteData":${note}}}}</script>
  <script>window.__SETUP_SERVER_STATE__={}</script></body></html>`;

describe("xiaohongshuNoteDetails", () => {
  test("reads who posted a video, when, its length and its shape", () => {
    const html = page(
      JSON.stringify({
        user: { userId: "62944e23000000002102ab04", nickName: "庞颖" },
        time: 1792212248000,
        imageList: [{ width: 1440, height: 1921 }],
        video: {
          capa: { duration: 53 },
          media: { stream: { h264: [{ width: 720, height: 1280 }], h265: [] } },
        },
      }),
    );
    expect(xiaohongshuNoteDetails(html)).toEqual({
      creator: "庞颖",
      publishedAt: "2026-10-17T04:44:08.000Z",
      durationSeconds: 53,
      width: 720,
      height: 1280,
    });
  });

  test("gives an image note the shape of its first image", () => {
    const html = page(
      `{"user":{"nickName":"某某"},"time":1792212248000,"video":undefined,"imageList":[{"width":1440,"height":1921},{"width":1080,"height":1080}]}`,
    );
    expect(xiaohongshuNoteDetails(html)).toEqual({
      creator: "某某",
      publishedAt: "2026-10-17T04:44:08.000Z",
      width: 1440,
      height: 1921,
    });
  });

  test.each([
    ["has no app data", "<html><title>A note</title></html>"],
    ["has app data that can't be read", page("{oops")],
    ["has no note in its app data", page("undefined")],
  ])("returns nothing when the page %s", (_, html) => {
    expect(xiaohongshuNoteDetails(html)).toEqual({});
  });
});
