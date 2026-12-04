import {
  jest,
  describe,
  test,
  expect,
  beforeAll,
  beforeEach,
} from '@jest/globals';

jest.unstable_mockModule('@actions/core', () => ({
  getInput: jest.fn(),
  setOutput: jest.fn(),
  setFailed: jest.fn(),
  info: jest.fn(),
  error: jest.fn(),
}));

jest.unstable_mockModule('@actions/github', () => ({
  getOctokit: jest.fn(),
  context: {
    repo: { owner: 'owner', repo: 'repo' },
    sha: 'sha',
  },
}));

jest.unstable_mockModule('axios', () => ({
  default: {
    post: jest.fn().mockResolvedValue({}),
    isAxiosError: jest.fn().mockReturnValue(false),
  },
}));

jest.unstable_mockModule('fs', () => {
  const mockFs = {
    existsSync: jest.fn().mockReturnValue(false),
    readFileSync: jest.fn(),
    promises: { access: jest.fn() },
  };
  return { default: mockFs };
});

let core, getOctokit, context, fs, run;

beforeAll(async () => {
  core = await import('@actions/core');
  const githubMod = await import('@actions/github');
  getOctokit = githubMod.getOctokit;
  context = githubMod.context;
  const fsMod = await import('fs');
  fs = fsMod.default;
  const runMod = await import('../src/create-release.js');
  run = runMod.default;
});

/* eslint-disable no-undef */
describe('Create Release', () => {
  let createRelease;

  beforeEach(() => {
    createRelease = jest.fn().mockReturnValueOnce({
      data: {
        id: 'releaseId',
        html_url: 'htmlUrl',
        upload_url: 'uploadUrl',
      },
    });

    context.repo = {
      owner: 'owner',
      repo: 'repo',
    };
    context.sha = 'sha';

    const github = {
      rest: {
        repos: {
          createRelease,
        },
      },
    };

    getOctokit.mockImplementation(() => github);
  });

  test('Create release endpoint is called', async () => {
    core.getInput
      .mockReset()
      .mockReturnValueOnce('refs/tags/v1.0.0')
      .mockReturnValueOnce('myRelease')
      .mockReturnValueOnce('myBody')
      .mockReturnValueOnce('false')
      .mockReturnValueOnce('false');

    await run();

    expect(createRelease).toHaveBeenCalledWith({
      owner: 'owner',
      repo: 'repo',
      tag_name: 'v1.0.0',
      name: 'myRelease',
      body: 'myBody',
      draft: false,
      prerelease: false,
      target_commitish: 'sha',
    });
  });

  test('Draft release is created', async () => {
    core.getInput
      .mockReset()
      .mockReturnValueOnce('refs/tags/v1.0.0')
      .mockReturnValueOnce('myRelease')
      .mockReturnValueOnce('myBody')
      .mockReturnValueOnce('true')
      .mockReturnValueOnce('false');

    await run();

    expect(createRelease).toHaveBeenCalledWith({
      owner: 'owner',
      repo: 'repo',
      tag_name: 'v1.0.0',
      name: 'myRelease',
      body: 'myBody',
      draft: true,
      prerelease: false,
      target_commitish: 'sha',
    });
  });

  test('Pre-release release is created', async () => {
    core.getInput
      .mockReset()
      .mockReturnValueOnce('refs/tags/v1.0.0')
      .mockReturnValueOnce('myRelease')
      .mockReturnValueOnce('myBody')
      .mockReturnValueOnce('false')
      .mockReturnValueOnce('true');

    await run();

    expect(createRelease).toHaveBeenCalledWith({
      owner: 'owner',
      repo: 'repo',
      tag_name: 'v1.0.0',
      name: 'myRelease',
      body: 'myBody',
      draft: false,
      prerelease: true,
      target_commitish: 'sha',
    });
  });

  test('Release with empty body is created', async () => {
    core.getInput
      .mockReset()
      .mockReturnValueOnce('refs/tags/v1.0.0')
      .mockReturnValueOnce('myRelease')
      .mockReturnValueOnce('') // <-- The default value for body in action.yml
      .mockReturnValueOnce('false')
      .mockReturnValueOnce('false');

    await run();

    expect(createRelease).toHaveBeenCalledWith({
      owner: 'owner',
      repo: 'repo',
      tag_name: 'v1.0.0',
      name: 'myRelease',
      body: '',
      draft: false,
      prerelease: false,
      target_commitish: 'sha',
    });
  });

  test('Release body based on file', async () => {
    core.getInput
      .mockReset()
      .mockReturnValueOnce('refs/tags/v1.0.0')
      .mockReturnValueOnce('myRelease')
      .mockReturnValueOnce('') // <-- The default value for body in action.yml
      .mockReturnValueOnce('false')
      .mockReturnValueOnce('false')
      .mockReturnValueOnce(null)
      .mockReturnValueOnce('notes.md');

    fs.readFileSync = jest
      .fn()
      .mockReturnValueOnce(
        '# this is a release\nThe markdown is strong in this one.',
      );

    await run();

    expect(createRelease).toHaveBeenCalledWith({
      owner: 'owner',
      repo: 'repo',
      tag_name: 'v1.0.0',
      name: 'myRelease',
      body: '# this is a release\nThe markdown is strong in this one.',
      draft: false,
      prerelease: false,
      target_commitish: 'sha',
    });
  });

  test('Outputs are set', async () => {
    core.getInput
      .mockReset()
      .mockReturnValueOnce('refs/tags/v1.0.0')
      .mockReturnValueOnce('myRelease')
      .mockReturnValueOnce('myBody')
      .mockReturnValueOnce('false')
      .mockReturnValueOnce('false');

    core.setOutput.mockClear();

    await run();

    expect(core.setOutput).toHaveBeenNthCalledWith(1, 'id', 'releaseId');
    expect(core.setOutput).toHaveBeenNthCalledWith(2, 'html_url', 'htmlUrl');
    expect(core.setOutput).toHaveBeenNthCalledWith(
      3,
      'upload_url',
      'uploadUrl',
    );
  });

  test('Action fails elegantly', async () => {
    core.getInput
      .mockReset()
      .mockReturnValueOnce('refs/tags/v1.0.0')
      .mockReturnValueOnce('myRelease')
      .mockReturnValueOnce('myBody')
      .mockReturnValueOnce('false')
      .mockReturnValueOnce('false');

    createRelease.mockRestore();
    createRelease.mockImplementation(() => {
      throw new Error('Error creating release');
    });

    core.setOutput.mockClear();
    core.setFailed.mockClear();

    await run();

    expect(createRelease).toHaveBeenCalled();
    expect(core.setFailed).toHaveBeenCalledWith('Error creating release');
    expect(core.setOutput).toHaveBeenCalledTimes(0);
  });
});
