// Dependencies
var express = require('express');
var http = require('http');
var path = require('path');
var socketIO = require('socket.io');
var siofu = require("socketio-file-upload");

const fs = require('fs');
const e = require('express');

var app = express();
var server = http.Server(app);
var io = socketIO(server);

app.set('port', 5000);
app.use(siofu.router);
app.use(express.static('static'))

var isPlaying = false;
var owner;
var numPlayers = 0;
var hasUploaded = {};
var hasSubmitted = {};
var playerNames = {};
var playerScores = {};
var numberOfNameSubmissions = 0;
var numberOfNextRound = 0;
var uploadedImages = {};

var currentRound = 0;
var maxRounds = 3;

// Routing
/*app.get('/', function(request, response) {
    response.sendFile(path.join(__dirname, 'static/index.html'));
});*/

// Starts the server.
server.listen(5000, function() {
    console.log('Starting server on port 5000');
});

// Add the WebSocket handlers
io.on('connection', function(socket) {
    console.log("Player joined");

    socket.emit("getChosen", Object.values(playerNames));

    var uploader = new siofu();
    uploader.dir = "static/uploads";
    uploader.listen(socket);

    socket.on("nextRound", function() {
        console.log("next round wanted");

        numberOfNextRound++;

        if (numberOfNextRound == numPlayers) {
            console.log("beginning new round");
            startRound();
        }
    });

    socket.on("submitNames", function(submission) {
        if (hasSubmitted[socket.id] == false) {
            var index = 0;
            var numCorrect = 0;

            Object.values(uploadedImages).forEach(file => {
                if (submission.length > index) {
                    var guessedName = submission[index];
                    var trueName = file.meta.screenshotNameChoice;

                    if (guessedName == trueName) {
                        playerScores[socket.id]++;
                        numCorrect++;
                    }
                }
                index++;
            });

            socket.emit("roundScore", numCorrect);

            console.log(playerNames[socket.id] + "'s score is now " + playerScores[socket.id]);

            numberOfNameSubmissions++;
            if (numberOfNameSubmissions == numPlayers) {
                setScoreboard();

                // build revelations
                var revelations = {};

                Object.values(uploadedImages).forEach(file => {
                    revelations[file.name] = file.meta.screenshotNameChoice;
                });

                io.emit("revelations", revelations);

                if (currentRound > maxRounds) {
                    console.log("Game over!");
                    io.emit("endGame");
                    reset();
                } else {
                    io.emit("allNamesSubmitted");
                }
            }
        }
    });

    // Do something when a file is saved:
    uploader.on("saved", function(event) {
        if (hasUploaded[socket.id] == false) {
            socket.emit("uploadSuccessful");

            hasUploaded[socket.id] = true;
            //console.log(uploadedImages);
            //console.log(hasUploaded);

            // randomize name
            var split = event.file.name.split(".");

            if (split.length < 2) {
                split[1] = "png";
            }

            var newName = (Math.floor(Math.random() * 1000000)).toString() + "." + split[1];

            fs.rename("static/uploads/" + event.file.name, "static/uploads/" + newName, function(err) {
                if (err) console.log('ERROR: ' + err);
            });

            event.file.name = newName;

            uploadedImages[socket.id] = event.file;

            // Check if all players have uploaded
            var allTrue = true;

            Object.values(hasUploaded).forEach(value => {
                if (value == false) {
                    allTrue = false;
                }
            });

            if (allTrue) {
                console.log("All players have submitted a screenshot");

                // Create a list of all uploads
                var fileNames = [];
                Object.values(uploadedImages).forEach(file => {
                    fileNames.push("uploads/" + file.name);
                });

                // Emit event
                io.emit("allUploaded", fileNames);
            }
        }
    });

    // Error handler:
    uploader.on("error", function(event) {
        console.log("Error from uploader", event);
    });

    socket.on("choosePlayer", (player) => {
        if (!isPlaying) {
            var alreadyChosen = false;

            Object.values(playerNames).forEach(name => {
                if (player == name) {
                    socket.emit("alreadyChosen");
                    console.log("Player tried to choose player already chosen!");
                    alreadyChosen = true;
                }
            });

            if (!alreadyChosen) {
                playerNames[socket.id] = player;
                playerScores[socket.id] = 0;
                socket.emit("goodPlayer");
                io.emit("disablePlayer", player);

                if (numPlayers == 0 || owner == -1) {
                    console.log("first player joined! making them owner");
                    owner = socket.id;
                    socket.emit("owner");
                }

                numPlayers++;
            }
        } else {
            socket.emit("gameAlreadyStarted");
        }
    });

    socket.on("startGame", () => {
        if (socket.id == owner && !isPlaying) {
            if (numPlayers < 2) {
                socket.emit("needMorePlayers");
            } else {
                console.log("Owner said to start the game");

                isPlaying = true;

                io.emit("start");

                currentRound = 0;
                startRound();
            }
        }
    });

    socket.on('disconnect', () => {
        if (playerNames[socket.id] != null) {
            io.emit("enablePlayer", playerNames[socket.id]);
            console.log(playerNames[socket.id] + ' disconnected');
            delete playerNames[socket.id];
            delete playerScores[socket.id];
            numPlayers--;

            // assign new owner if needed
            if (owner == socket.id) {
                if (numPlayers > 0) {
                    owner = Object.keys(playerNames)[0];
                    console.log("Owner left, new owner assigned to " + owner);
                    io.sockets.connected[owner].emit("owner");
                }
            }
        } else {
            console.log('user disconnected before even joining :(');
        }

        // reset if all players disconnect
        if (numPlayers == 0) {
            reset();
        }
    });
});

function setScoreboard() {
    var scores = {};

    // Sort player scores
    playerScoresSorted = Object.keys(playerScores).sort(function(a, b) { return playerScores[b] - playerScores[a] });

    playerScoresSorted.forEach(function(id) {
        scores[playerNames[id]] = playerScores[id];
    });

    console.log(scores);

    io.emit("setScoreboard", scores);
}

function startRound() {
    // delete all files
    currentRound++;
    numberOfNameSubmissions = 0;
    numberOfNextRound = 0;
    uploadedImages = {};
    hasSubmitted = {};
    hasUploaded = {};

    Object.keys(playerNames).forEach(id => {
        hasSubmitted[id] = false;
        hasUploaded[id] = false;
    });

    io.emit("beginRound");
}

function reset() {
    console.log("resetting");

    fs.readdir('./static/uploads', (err, files) => {
        if (err) throw err;

        for (const file of files) {
            fs.unlink(path.join('./static/uploads', file), err => {
                if (err) throw err;
            });
        }
    });

    isPlaying = false;
    owner = -1;
    numPlayers = 0;
    hasUploaded = {};
    hasSubmitted = {};
    playerNames = {};
    playerScores = {};
    numberOfNameSubmissions = 0;
    numberOfNextRound = 0;
    uploadedImages = {};

    currentRound = 0;
    maxRounds = 2;
}

//io.on("username")

/*setInterval(function () {
    io.sockets.emit('message', 'hi!');
}, 1000);
*/